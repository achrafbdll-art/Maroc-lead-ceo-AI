import { Type } from '@google/genai';
import { z } from 'zod';
import { DEFAULT_AGENCY_NAME } from '../../config/defaults.ts';
import { LanguageSchema, OutreachMessagesSchema } from '../../shared/schemas.ts';
import { generateStructuredJson, isGeminiConfigured } from '../services/gemini.ts';
import { getAgentModel, type AgentDefinition } from './base.ts';

export const Agent7InputSchema = z.object({
  company_name: z.string(),
  city: z.string(),
  sector: z.string(),
  recommended_service: z.string(),
  detected_needs: z.array(z.string()),
  language: LanguageSchema.default('fr'),
  agency_name: z.string().default(DEFAULT_AGENCY_NAME),
});

export const Agent7OutputSchema = OutreachMessagesSchema;

export type Agent7Input = z.infer<typeof Agent7InputSchema>;
export type Agent7Output = z.infer<typeof Agent7OutputSchema>;

export const outreachDrafterAgent: AgentDefinition<typeof Agent7InputSchema, typeof Agent7OutputSchema> = {
  id: 'outreach-drafter',
  agentNumber: 7,
  name: 'Agent de prospection',
  modelTier: 'worker',
  allowedTools: [],
  limits: { timeoutMs: 20000, maxRetries: 2, rateLimitPerMinute: 25 },
  systemInstruction:
    'Rédige des brouillons de prospection B2B respectueux (Email, WhatsApp, LinkedIn) basés uniquement sur les constats réels. Mention OBLIGATOIRE du droit d’opposition (Loi 09-08). Aucun envoi automatique.',
  inputSchema: Agent7InputSchema,
  outputSchema: Agent7OutputSchema,
};

function ensureOptOut(text: string): string {
  if (/09-08|stop|ne plus/i.test(text)) return text;
  return `${text}\n\n---\nConformité Loi 09-08 (CNDP) : message professionnel issu de sources publiques. Répondez « STOP » pour ne plus être contacté.`;
}

export async function runOutreachDrafter(rawInput: Agent7Input): Promise<Agent7Output> {
  const input = outreachDrafterAgent.inputSchema.parse(rawInput);
  const topNeed = input.detected_needs[0] || input.recommended_service;

  if (isGeminiConfigured()) {
    try {
      const res = await generateStructuredJson<Agent7Output>({
        model: getAgentModel(outreachDrafterAgent),
        systemInstruction: outreachDrafterAgent.systemInstruction,
        prompt: `Rédige 3 brouillons de messages B2B personnalisés (email, whatsapp, linkedin) en "${input.language}" pour "${input.company_name}" (${input.sector} à ${input.city}). Constat principal : "${topNeed}". Service conseillé : "${input.recommended_service}". Agence expéditrice : "${input.agency_name}". Inclus obligatoirement une mention courte de désinscription (Loi 09-08).`,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            email: { type: Type.STRING },
            whatsapp: { type: Type.STRING },
            linkedin: { type: Type.STRING },
            uncertainties: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['email', 'whatsapp', 'linkedin', 'uncertainties'],
        },
      });
      return outreachDrafterAgent.outputSchema.parse({
        email: ensureOptOut(res.data.email),
        whatsapp: ensureOptOut(res.data.whatsapp),
        linkedin: res.data.linkedin,
        uncertainties: res.data.uncertainties,
      });
    } catch {
      // Fall back to deterministic template
    }
  }

  const email = ensureOptOut(
    `Bonjour l'équipe de ${input.company_name},\n\nLors d'une analyse de présence digitale locale à ${input.city} dans le secteur ${input.sector}, nous avons relevé un axe d'amélioration concret : ${topNeed.toLowerCase()}.\n\nChez ${input.agency_name}, nous aidons les entreprises marocaines à transformer leur visibilité locale en demandes entrantes (${input.recommended_service.toLowerCase()}).\n\nSouhaitez-vous que je vous partage un bref diagnostic personnalisé ?\n\nCordialement,\n${input.agency_name}`
  );

  const whatsapp = ensureOptOut(
    `Bonjour ${input.company_name}, ici ${input.agency_name}. Nous avons repéré une piste rapide pour renforcer votre visibilité à ${input.city} (${topNeed.toLowerCase()}). Puis-je vous envoyer un résumé en 3 points ?`
  );

  const linkedin = `Bonjour, je dirige l'accompagnement digital local chez ${input.agency_name} au Maroc. Au vu de votre activité (${input.sector}) à ${input.city}, je serais ravi d'échanger sur votre acquisition locale (${input.recommended_service.toLowerCase()}).`;

  return outreachDrafterAgent.outputSchema.parse({
    email,
    whatsapp,
    linkedin,
    uncertainties: [
      isGeminiConfigured()
        ? 'Messages générés par modèle de repli.'
        : 'Mode MOCK : messages préparés par gabarit structuré (Gemini non configuré). Validation humaine requise avant tout envoi manuel.',
    ],
  });
}
