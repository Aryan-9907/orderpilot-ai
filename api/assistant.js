import { handler } from '../netlify/functions/assistant.mjs';
import { runNetlifyHandler } from './_shared/netlifyHandler.js';

export default function assistant(request, response) {
  return runNetlifyHandler(request, response, handler);
}
