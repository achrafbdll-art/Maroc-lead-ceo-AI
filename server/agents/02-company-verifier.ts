import { z } from 'zod';
import { normalizeMoroccanPhone } from '../services/deduplication.ts';
import type { AgentDefinition } from './base.ts';

export const Agent2InputSchema = z.object({
  company_name: z.string(),
  city: z.string(),
  website: z.string().nullable(),
  professional_phone: z.string().nullable(),
  professional_email: z.string().nullable(),
  public_source_url: z.string(),
  rating: z.number().nullable(),
  user_rating_count: z.number().nullable(),
});

export const Agent2OutputSchema = z.object({
  confidence_score: z.number().min(0).max(100),
  confidence_level: z.enum(['élevé', 'moyen', 'faible']),
  normalized_phone: z.string().nullable(),
  inconsistencies: z.array(z.string()),
  requires_human_verification: z.boolean(),
  uncertainties: z.array(z.string()),
});

export type Agent2Input = z.infer<typeof Agent2InputSchema>;
export type Agent2Output = z.infer<typeof Agent2OutputSchema>;

export const companyVerifierAgent: AgentDefinition<typeof Agent2InputSchema, typeof Agent2OutputSchema> = {
  id: 'company-verifier',
  agentNumber: 2,
  name: 'Vérificateur d’entreprise',
  modelTier: 'cheap',
  allowedTools: ['url_context', 'deterministic_normalizer'],
  limits: { timeoutMs: 15000, maxRetries: 2, rateLimitPerMinute: 40 },
  systemInstruction:
    'Vérifie la cohérence des coordonnées publiques d’une entreprise marocaine et relève toute incohérence sans jamais inventer de donnée.',
  inputSchema: Agent2InputSchema,
  outputSchema: Agent2OutputSchema,
};

export async function runCompanyVerifier(rawInput: Agent2Input): Promise<Agent2Output> {
  const input = companyVerifierAgent.inputSchema.parse(rawInput);
  const inconsistencies: string[] = [];
  const uncertainties: string[] = [];

  let score = 40;
  if (input.public_source_url.startsWith('http')) score += 20;
  else inconsistencies.push('URL source publique invalide ou manquante');

  const normalizedPhone = normalizeMoroccanPhone(input.professional_phone);
  if (normalizedPhone) {
    score += 18;
    if (!normalizedPhone.startsWith('+212')) {
      inconsistencies.push(`Indicatif téléphonique inhabituel pour le Maroc (${normalizedPhone})`);
      score -= 10;
    }
  } else {
    uncertainties.push('Téléphone professionnel absent ou non normalisable au format +212');
  }

  if (input.website) {
    score += 12;
  } else {
    uncertainties.push('Aucun site web associé à la fiche publique');
  }

  if (input.professional_email) {
    score += 10;
  } else {
    uncertainties.push('Email professionnel public non trouvé');
  }

  if ((input.user_rating_count ?? 0) >= 5) {
    score += 5;
  }

  const bounded = Math.max(0, Math.min(100, score));
  const confidence_level: 'élevé' | 'moyen' | 'faible' =
    bounded >= 80 ? 'élevé' : bounded >= 55 ? 'moyen' : 'faible';

  return companyVerifierAgent.outputSchema.parse({
    confidence_score: bounded,
    confidence_level,
    normalized_phone: normalizedPhone,
    inconsistencies,
    requires_human_verification: confidence_level === 'faible' || inconsistencies.length > 0,
    uncertainties,
  });
}
