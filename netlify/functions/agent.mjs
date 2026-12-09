import { GoogleGenAI } from '@google/genai';
import {
  AGENT_FUNCTION_DECLARATIONS,
  buildAgentSystemInstruction,
  executeAgentTool,
} from '../../src/services/agentTools.js';
import { authenticateGeminiRequest } from './_shared/auth.mjs';
import { getGeminiApiKeys, withGeminiKeyFallback } from './_shared/geminiKeys.mjs';

const MODEL_NAME = 'gemini-3.8-flash';
const MAX_TOOL_ROUNDS = 8;

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
    body: JSON.stringify(payload),
  };
}

function deduplicateCards(cards = []) {
  const seen = new Set();
  return cards.filter((card) => {
    if (!card?.id || seen.has(card.id)) return false;
    seen.add(card.id);
    return true;
  });
}

function toGeminiContents(messages = []) {
  return messages
    .filter((m) => m && typeof m.text === 'string' && m.text.trim())
    .map((m) => ({
      role: m.sender === 'customer' ? 'user' : 'model',
      parts: [{ text: m.text }],
    }));
}

export async function handler(event) {
  if (event.httpMethod && event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' });
  }

  const apiKeys = getGeminiApiKeys();
  if (!apiKeys.length) {
    return jsonResponse(503, {
      error: 'GEMINI_API_KEY is not configured on the server.',
      fallbackRequired: true,
    });
  }

  const bodyText = event.body || '';
  if (Buffer.byteLength(bodyText, 'utf8') > 256_000) {
    return jsonResponse(413, { error: 'Request is too large.' });
  }

  let body;
  try {
    body = JSON.parse(bodyText || '{}');
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON request body.' });
  }

  const { storeState = {} } = body;
  const suppliedConversation = body.conversation || {};
  const messages = Array.isArray(suppliedConversation.messages)
    ? suppliedConversation.messages.slice(-20).map((message) => ({
        ...message,
        text: String(message?.text || '').slice(0, 2000),
      }))
    : [];
  if (messages.length === 0) {
    return jsonResponse(400, { error: 'Conversation messages are required.' });
  }
  const conversation = { ...suppliedConversation, messages };

  const authentication = await authenticateGeminiRequest(event);
  if (!authentication.ok) {
    return jsonResponse(authentication.statusCode, { error: authentication.error });
  }

  try {
    return await withGeminiKeyFallback(apiKeys, async (apiKey) => {
    // Each key attempt gets fresh state so failed tool rounds cannot leak into retries.
    const workingState = {
      settings: structuredClone(storeState.settings || {}),
      products: structuredClone(storeState.products || []),
      orders: structuredClone(storeState.orders || []),
      whatsappAlerts: structuredClone(storeState.whatsappAlerts || []),
      toolLogs: [],
      toolsUsed: [],
      productCards: [],
      newOrders: [],
      newAlerts: [],
      unmetRequests: [],
      escalated: false,
      escalationReason: '',
    };
    const ai = new GoogleGenAI({ apiKey });
    const systemInstruction = buildAgentSystemInstruction(workingState, conversation);
    const contents = toGeminiContents(messages);

    let response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents,
      config: {
        systemInstruction,
        tools: [{ functionDeclarations: AGENT_FUNCTION_DECLARATIONS }],
        temperature: 0.25,
      },
    });

    let round = 0;
    while (response?.functionCalls?.length && round < MAX_TOOL_ROUNDS) {
      round += 1;

      const modelContent = response.candidates?.[0]?.content;
      if (modelContent) {
        contents.push(modelContent);
      }

      const functionResponseParts = [];
      for (const call of response.functionCalls) {
        const result = executeAgentTool(call.name, call.args || {}, workingState, {
          conversationId: conversation.id,
          customerName: conversation.customerName,
          customerContact: conversation.customerHandle,
          messages: conversation.messages,
        });
        functionResponseParts.push({
          functionResponse: {
            name: call.name,
            response: { result },
          },
        });
      }

      contents.push({
        role: 'user',
        parts: functionResponseParts,
      });

      response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: AGENT_FUNCTION_DECLARATIONS }],
          temperature: 0.25,
        },
      });
    }

    const replyText =
      (response?.text || '').trim() ||
      'Thanks for reaching out! Could you share which product, color, and size you are looking for?';

    return jsonResponse(200, {
      replyText,
      products: deduplicateCards(workingState.productCards).slice(0, 3),
      toolsUsed: [...new Set(workingState.toolsUsed)],
      toolLogs: workingState.toolLogs,
      newOrders: workingState.newOrders,
      newAlerts: workingState.newAlerts,
      updatedProducts: workingState.products,
      unmetRequests: workingState.unmetRequests,
      escalated: workingState.escalated,
      escalationReason: workingState.escalationReason,
      engine: MODEL_NAME,
    });
    });
  } catch (err) {
    return jsonResponse(502, {
      error: 'Gemini could not complete this request with the configured keys.',
      fallbackRequired: true,
    });
  }
}
