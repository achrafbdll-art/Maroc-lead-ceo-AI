import { GoogleGenAI, type Schema } from '@google/genai';

let cachedClient: GoogleGenAI | null = null;

export function isGeminiConfigured(): boolean {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) return false;
  if (/^(MY_|VOTRE_|CLE_|ID_|PLACEHOLDER|A_DEFINIR)/i.test(key)) return false;
  return true;
}

export function getGeminiClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export async function withExponentialRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 2,
  baseDelayMs = 600
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt === maxRetries) break;
      const delay = baseDelayMs * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}

export interface StructuredGeminiResult<T> {
  data: T;
  promptTokens: number;
  outputTokens: number;
}

export async function generateStructuredJson<T>(params: {
  model: string;
  systemInstruction: string;
  prompt: string;
  responseSchema: Schema;
}): Promise<StructuredGeminiResult<T>> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY non configurée');
  }

  return withExponentialRetry(async () => {
    const response = await ai.models.generateContent({
      model: params.model,
      contents: params.prompt,
      config: {
        systemInstruction: params.systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: params.responseSchema,
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText) as T;
    const usage = response.usageMetadata;

    return {
      data: parsed,
      promptTokens: usage?.promptTokenCount ?? 0,
      outputTokens: usage?.candidatesTokenCount ?? 0,
    };
  });
}

export async function searchWithGrounding(params: {
  model: string;
  systemInstruction: string;
  prompt: string;
}): Promise<{
  text: string;
  sources: Array<{ uri: string; title: string }>;
  promptTokens: number;
  outputTokens: number;
}> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY non configurée');
  }

  return withExponentialRetry(async () => {
    const response = await ai.models.generateContent({
      model: params.model,
      contents: params.prompt,
      config: {
        systemInstruction: params.systemInstruction,
        tools: [{ googleSearch: {} }],
      },
    });

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources: Array<{ uri: string; title: string }> = [];
    for (const chunk of chunks) {
      if (chunk.web?.uri) {
        sources.push({
          uri: chunk.web.uri,
          title: chunk.web.title || chunk.web.uri,
        });
      }
    }

    return {
      text: response.text ?? '',
      sources,
      promptTokens: response.usageMetadata?.promptTokenCount ?? 0,
      outputTokens: response.usageMetadata?.candidatesTokenCount ?? 0,
    };
  });
}
