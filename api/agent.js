import { handler } from '../netlify/functions/agent.mjs';
import { runNetlifyHandler } from './_shared/netlifyHandler.js';

export default function agent(request, response) {
  return runNetlifyHandler(request, response, handler);
}
