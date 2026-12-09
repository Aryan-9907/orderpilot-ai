import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function attachAgentMiddleware(middlewares, env) {
  middlewares.use(async (req, res, next) => {
    const cleanUrl = (req.url || '').split('?')[0];
    const isAssistant =
      cleanUrl === '/.netlify/functions/assistant' || cleanUrl === '/api/assistant';
    const validEndpoint =
      isAssistant ||
      cleanUrl === '/.netlify/functions/agent' ||
      cleanUrl === '/api/agent';
    if (!validEndpoint) {
      return next();
    }

    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Method not allowed' }));
      return undefined;
    }

    if (env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY) {
      process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
    }
    if (env.VITE_FIREBASE_API_KEY && !process.env.VITE_FIREBASE_API_KEY) {
      process.env.VITE_FIREBASE_API_KEY = env.VITE_FIREBASE_API_KEY;
    }

    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', async () => {
      try {
        const rawBody = Buffer.concat(chunks).toString('utf8');
        const { handler } = isAssistant
          ? await import('./netlify/functions/assistant.mjs')
          : await import('./netlify/functions/agent.mjs');
        const result = await handler({
          httpMethod: 'POST',
          body: rawBody,
          headers: req.headers,
        });
        res.statusCode = result.statusCode || 200;
        if (result.headers) {
          Object.entries(result.headers).forEach(([k, v]) => res.setHeader(k, v));
        }
        res.end(result.body);
      } catch (err) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: err?.message || 'Agent middleware error', fallbackRequired: true }));
      }
    });
    return undefined;
  });
}

function orderpilotAgentPlugin() {
  let loadedEnv = {};
  return {
    name: 'orderpilot-gemini-agent-middleware',
    configResolved(config) {
      loadedEnv = loadEnv(config.mode, config.root, '');
    },
    configureServer(server) {
      attachAgentMiddleware(server.middlewares, loadedEnv);
    },
    configurePreviewServer(server) {
      attachAgentMiddleware(server.middlewares, loadedEnv);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), orderpilotAgentPlugin()],
});
