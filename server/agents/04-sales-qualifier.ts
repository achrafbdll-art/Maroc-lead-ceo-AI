import { Type } from '@google/genai';
import { z } from 'zod';
import { ScoreBreakdownItemSchema, WebsiteQualitySchema } from '../../shared/schemas.ts';
import { computeCommercialScore } from '../orchestrator/scoringEngine.ts';
import { generateStructuredJson, isGeminiConfigured } from '../services/gemini.ts';
import { getAgentModel, type AgentDefinition } from './base.ts';

export const Agent4InputSchema = z.object({
  company_name: z.string(),
  sector: z.string(),
  city: z.string(),
  hasWebsite: z.boolean(),
  website: z.string().nullable(),
  websiteQuality: WebsiteQualitySchema,
  isMobileFriendly: z.boolean().nullable(),
  hasContactForm: z.boolean().nullable(),
  hasWhatsappLink: z.boolean().nullable(),
  gbpRating: z.number().nullable(),
  gbpReviewCount: z.number().nullable(),
  hasGooglePlaceId: z.boolean(),
  isHighInterestSector: z.boolean(),
  professionalPhone: z.string().nullable(),
  professionalEmail: z.string().nullable(),
  publicSourceUrl: z.string(),
});

export const Agent4OutputSchema = z.object({
  commercial_score: z.number().min(0).max(100),
  score_breakdown: z.array(ScoreBreakdownItemSchema),
  detected_needs: z.array(z.string()),
  recommended_service: z.string(),
  explanation: z.string(),
  uncertainties: z.array(z.string()),
});

export type Agent4Input = z.infer<typeof Agent4InputSchema>;
export type Agent4Output = z.infer<typeof Agent4OutputSchema>;

export const salesQualifierAgent: AgentDefinition<typeof Agent4InputSchema, typeof Agent4OutputSchema> = {
  id: 'sales-qualifier',
  agentNumber: 4,
  name: 'Qualificateur commercial',
  modelTier: 'cheap',
  allowedTools: ['deterministic_scoring_engine'],
  limits: { timeoutMs: 12000, maxRetries: 1, rateLimitPerMinute: 40 },
  systemInstruction:
    'Le score est calculé par le code déterministe. Rédige uniquement une explication commerciale claire en français à partir des preuves fournies.',
  inputSchema: Agent4InputSchema,
  outputSchema: Agent4OutputSchema,
};

export async function runSalesQualifier(rawInput: Agent4Input): Promise<Agent4Output> {
  const input = salesQualifierAgent.inputSchema.parse(rawInput);

  // Deterministic score computation — never delegated to LLM
  const scored = computeCommercialScore({
    hasWebsite: input.hasWebsite,
    website: input.website,
    websiteQuality: input.websiteQuality,
    isOutdatedSite: input.websiteQuality === 'faible',
    isMobileFriendly: input.isMobileFriendly,
    hasContactForm: input.hasContactForm,
    hasWhatsappLink: input.hasWhatsappLink,
    poorLocalVisibility: !input.hasWebsite || (input.gbpReviewCount ?? 0) < 20,
    gbpRating: input.gbpRating,
    gbpReviewCount: input.gbpReviewCount,
    hasGooglePlaceId: input.hasGooglePlaceId,
    isHighInterestSector: input.isHighInterestSector,
    sectorName: input.sector,
    confirmedActivity: true,
    professionalPhone: input.professionalPhone,
    professionalEmail: input.professionalEmail,
    publicSourceUrl: input.publicSourceUrl,
  });

  const uncertainties = scored.breakdown.filter((b) => b.uncertain).map((b) => `${b.label} : ${b.evidence}`);

  let explanation = `Score commercial de ${scored.totalScore}/100 pour ${input.company_name} (${input.city}). Priorité recommandée : ${scored.recommendedService}.`;

  if (isGeminiConfigured()) {
    try {
      const llmRes = await generateStructuredJson<{ explanation: string; uncertainties: string[] }>({
        model: getAgentModel(salesQualifierAgent),
        systemInstruction: salesQualifierAgent.systemInstruction,
        prompt: `Explique en 2 phrases factuelles en français pourquoi ${input.company_name} à ${input.city} obtient ${scored.totalScore}/100 avec les besoins suivants : ${scored.detectedNeeds.join(', ')}.`,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            explanation: { type: Type.STRING },
            uncertainties: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['explanation', 'uncertainties'],
        },
      });
      explanation = llmRes.data.explanation;
      uncertainties.push(...llmRes.data.uncertainties);
    } catch {
      uncertainties.push('Explication rédigée en mode déterministe (Gemini indisponible).');
    }
  }

  return salesQualifierAgent.outputSchema.parse({
    commercial_score: scored.totalScore,
    score_breakdown: scored.breakdown,
    detected_needs: scored.detectedNeeds,
    recommended_service: scored.recommendedService,
    explanation,
    uncertainties,
  });
}
