export interface ModelConfig {
  ORCHESTRATOR_MODEL: string;
  WORKER_MODEL: string;
  CHEAP_MODEL: string;
}

function resolveEnvModel(value: string | undefined, fallback: string): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return fallback;
  if (/^(ID_|MODELE_|MY_|VOTRE_|PLACEHOLDER|A_DEFINIR)/i.test(trimmed)) return fallback;
  if (!trimmed.startsWith('gemini-')) return fallback;
  return trimmed;
}

export const MODELS: ModelConfig = {
  // Configurable via env; defaults to active non-deprecated Gemini 4 / 3.1 models
  // Set ORCHESTRATOR_MODEL=gemini-4-neon when using a billing-enabled paid Gemini API key
  ORCHESTRATOR_MODEL: resolveEnvModel(process.env.ORCHESTRATOR_MODEL, 'gemini-4-hydrogen'),
  WORKER_MODEL: resolveEnvModel(process.env.WORKER_MODEL, 'gemini-4-hydrogen'),
  CHEAP_MODEL: resolveEnvModel(process.env.CHEAP_MODEL, 'gemini-3.1-flash-lite'),
};

export type ModelTier = 'orchestrator' | 'worker' | 'cheap';

export function resolveModelForTier(tier: ModelTier): string {
  switch (tier) {
    case 'orchestrator':
      return MODELS.ORCHESTRATOR_MODEL;
    case 'worker':
      return MODELS.WORKER_MODEL;
    case 'cheap':
      return MODELS.CHEAP_MODEL;
  }
}
