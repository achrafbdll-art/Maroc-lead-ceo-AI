import { z } from 'zod';
import { QaVerdictSchema } from '../../shared/schemas.ts';
import { isCandidateSuppressed, type SuppressionRecord } from '../services/deduplication.ts';
import type { AgentDefinition } from './base.ts';

const BLACK_HAT_PATTERNS = [
  /faux\s+avis/i,
  /acheter\s+des\s+(avis|liens|backlinks)/i,
  /achat\s+massif\s+de\s+liens/i,
  /spam\s+de\s+commentaires/i,
  /réseau(x)?\s+de\s+sites/i,
  /\bpbn\b/i,
  /pages?\s+satellites?/i,
  /faux\s+profils?/i,
  /contourner\s+(captcha|robots\.txt)/i,
];

export const Agent10InputSchema = z.object({
  prospect: z
    .object({
      company_name: z.string(),
      website: z.string().nullable(),
      professional_phone: z.string().nullable(),
      professional_email: z.string().nullable(),
      public_source_url: z.string(),
      collection_date: z.string(),
      personalized_message: z.string(),
    })
    .optional(),
  seoTextToCheck: z.string().optional(),
  suppressionEntries: z
    .array(
      z.object({
        normalizedDomain: z.string().nullable(),
        normalizedPhone: z.string().nullable(),
        normalizedEmail: z.string().nullable(),
        normalizedName: z.string().nullable(),
      })
    )
    .default([]),
});

export const Agent10OutputSchema = QaVerdictSchema;

export type Agent10Input = z.infer<typeof Agent10InputSchema>;
export type Agent10Output = z.infer<typeof Agent10OutputSchema>;

export const qaComplianceAgent: AgentDefinition<typeof Agent10InputSchema, typeof Agent10OutputSchema> = {
  id: 'qa-compliance',
  agentNumber: 10,
  name: 'QA & Conformité',
  modelTier: 'orchestrator',
  allowedTools: ['compliance_rule_engine'],
  limits: { timeoutMs: 15000, maxRetries: 1, rateLimitPerMinute: 40 },
  systemInstruction:
    'Tu es le garant QA, sécurité et conformité Loi 09-08 / SEO éthique. Rejette toute fiche sans source_url/date, toute donnée dans la suppression_list, et toute demande SEO black-hat.',
  inputSchema: Agent10InputSchema,
  outputSchema: Agent10OutputSchema,
};

export function containsBlackHatDirective(text: string): boolean {
  return BLACK_HAT_PATTERNS.some((pattern) => pattern.test(text));
}

export async function runQaCompliance(rawInput: Agent10Input): Promise<Agent10Output> {
  const input = qaComplianceAgent.inputSchema.parse(rawInput);
  const violations: string[] = [];
  const uncertainties: string[] = [];

  if (input.seoTextToCheck && containsBlackHatDirective(input.seoTextToCheck)) {
    violations.push(
      'Demande SEO non conforme bloquée : pratiques black-hat interdites (faux avis, achat de liens, PBN, spam ou contournement).'
    );
  }

  if (input.prospect) {
    const p = input.prospect;
    if (!p.public_source_url || !p.public_source_url.startsWith('http')) {
      violations.push('Source publique (public_source_url) absente ou invalide.');
    }
    if (!p.collection_date) {
      violations.push('Date de collecte (collection_date) manquante.');
    }

    const suppressionList: SuppressionRecord[] = input.suppressionEntries;
    if (isCandidateSuppressed(p, suppressionList)) {
      violations.push('Entreprise présente dans la liste de suppression (Loi 09-08 — Ne plus contacter).');
    }

    if (p.personalized_message && !/09-08|stop|ne plus/i.test(p.personalized_message)) {
      violations.push('Mention de désinscription / droit d’opposition Loi 09-08 absente du brouillon de message.');
    }

    if (!p.professional_phone && !p.professional_email) {
      uncertainties.push('Aucune coordonnée directe publique : vérification humaine nécessaire avant prospection.');
    }
  }

  let verdict: 'approuvé' | 'à corriger' | 'rejeté' = 'approuvé';
  if (violations.some((v) => v.includes('suppression') || v.includes('black-hat') || v.includes('Source publique'))) {
    verdict = 'rejeté';
  } else if (violations.length > 0) {
    verdict = 'à corriger';
  }

  const confidence = verdict === 'approuvé' ? (uncertainties.length ? 82 : 96) : verdict === 'à corriger' ? 60 : 25;

  return qaComplianceAgent.outputSchema.parse({
    verdict,
    confidence,
    violations,
    uncertainties,
  });
}
