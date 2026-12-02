import { GoogleGenerativeAI } from '@google/generative-ai';

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(API_KEY || '');

// Ordem de preferência. Se o modelo principal estiver sobrecarregado (503),
// indisponível para a conta (404) ou sem cota (429), tenta o próximo.
export const GEMINI_MODELS = ['gemini-flash-latest', 'gemini-flash-lite-latest'];

// Sob alta demanda o Google pode segurar a requisição por mais de 1 minuto antes
// de devolver 503, então cada modelo (exceto o último) tem um tempo limite curto.
const PRIMARY_TIMEOUT_MS = 12000;
const LAST_TIMEOUT_MS = 45000;

const isModelUnavailable = (err) =>
  /\[(503|404|429|500)\b|high demand|overloaded|no longer available|UNAVAILABLE|RESOURCE_EXHAUSTED|aborted/i
    .test(String(err?.message || err));

/**
 * Substituto de genAI.getGenerativeModel(): mesma interface generateContent(),
 * mas com fallback automático entre os modelos de GEMINI_MODELS.
 */
export function getGeminiModel() {
  return {
    async generateContent(request) {
      let lastError;
      for (const [i, name] of GEMINI_MODELS.entries()) {
        const timeout = i === GEMINI_MODELS.length - 1 ? LAST_TIMEOUT_MS : PRIMARY_TIMEOUT_MS;
        try {
          return await genAI.getGenerativeModel({ model: name }, { timeout }).generateContent(request);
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
