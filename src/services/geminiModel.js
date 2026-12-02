import { GoogleGenerativeAI } from '@google/generative-ai';

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(API_KEY || '');

// Ordem de preferência. Se o modelo principal estiver sobrecarregado (503),
// indisponível para a conta (404) ou sem cota (429), tenta o próximo.
export const GEMINI_MODELS = ['gemini-flash-latest', 'gemini-flash-lite-latest'];

const isModelUnavailable = (err) =>
  /\[(503|404|429|500)\b|high demand|overloaded|no longer available|UNAVAILABLE|RESOURCE_EXHAUSTED/i
    .test(String(err?.message || err));

/**
 * Substituto de genAI.getGenerativeModel(): mesma interface generateContent(),
 * mas com fallback automático entre os modelos de GEMINI_MODELS.
 */
export function getGeminiModel() {
  return {
    async generateContent(request) {
      let lastError;
      for (const name of GEMINI_MODELS) {
        try {
          return await genAI.getGenerativeModel({ model: name }).generateContent(request);
        } catch (err) {
          lastError = err;
          if (!isModelUnavailable(err)) throw err;
          console.warn(`[Gemini] Modelo ${name} indisponível, tentando o próximo...`, err?.message);
        }
      }
      throw lastError;
    },
  };
}
