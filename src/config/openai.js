import OpenAI from 'openai';
import ApiError from '../utils/ApiError.js';

let client = null;

/**
 * Lazily creates the OpenAI client on first use rather than at import time,
 * so the server can still boot (and every non-chat route keep working)
 * before OPENAI_API_KEY is configured.
 */
const getOpenAIClient = () => {
  if (client) return client;

  if (!process.env.OPENAI_API_KEY) {
    throw ApiError.internal(
      'The AI assistant is not configured yet. Set OPENAI_API_KEY.'
    );
  }

  client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
};

export default getOpenAIClient;
