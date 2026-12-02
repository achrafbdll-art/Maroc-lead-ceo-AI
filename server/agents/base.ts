import type { z } from 'zod';
import { resolveModelForTier, type ModelTier } from '../../config/models.ts';

export interface AgentDefinition<I extends z.ZodTypeAny, O extends z.ZodTypeAny> {
  id: string;
  agentNumber: number;
  name: string;
  modelTier: ModelTier;
  allowedTools: string[];
  limits: {
    timeoutMs: number;
    maxRetries: number;
    rateLimitPerMinute: number;
  };
  systemInstruction: string;
  inputSchema: I;
  outputSchema: O;
}

export function getAgentModel(agent: AgentDefinition<z.ZodTypeAny, z.ZodTypeAny>): string {
  return resolveModelForTier(agent.modelTier);
}
