import { Type } from '@google/genai';
import { z } from 'zod';
import { LanguageSchema } from '../../shared/schemas.ts';
import { generateStructuredJson, isGeminiConfigured } from '../services/gemini.ts';
import { getAgentModel, type AgentDefinition } from './base.ts';

export const Agent6InputSchema = z.object({
  title: z.string(),
  city: z.string(),
  keyword: z.string(),
  language: LanguageSchema.default('fr'),
  channel: z.enum(['page_locale', 'article_blog', 'post_gbp']).default('page_locale'),
});

export const Agent6OutputSchema = z.object({
  title: z.string(),
  body: z.string(),
  status: z.literal('brouillon'),
  uncertainties: z.array(z.string()),
});

export type Agent6Input = z.infer<typeof Agent6InputSchema>;
export type Agent6Output = z.infer<typeof Agent6OutputSchema>;

export const contentWriterAgent: AgentDefinition<typeof Agent6InputSchema, typeof Agent6OutputSchema> = {
  id: 'content-writer',
  agentNumber: 6,
  name: 'Agent de contenu',
  modelTier: 'worker',
  allowedTools: [],
  limits: { timeoutMs: 20000, maxRetries: 2, rateLimitPerMinute: 25 },
  systemInstruction:
    'Rédige des brouillons éditoriaux utiles et naturels pour le marché marocain. Le statut est TOUJOURS "brouillon" et ne doit jamais contenir de fausses preuves ou faux témoignages.',
  inputSchema: Agent6InputSchema,
  outputSchema: Agent6OutputSchema,
};

export async function runContentWriter(rawInput: Agent6Input): Promise<Agent6Output> {
  const input = contentWriterAgent.inputSchema.parse(rawInput);

  if (isGeminiConfigured()) {
    try {
      const res = await generateStructuredJson<{ title: string; body: string; uncertainties: string[] }>({
        model: getAgentModel(contentWriterAgent),
        systemInstruction: contentWriterAgent.systemInstruction,
        prompt: `Rédige un brouillon (${input.channel}) en langue "${input.language}" pour la ville "${input.city}" sur le mot-clé "${input.keyword}". Titre indicatif : "${input.title}".`,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            body: { type: Type.STRING },
            uncertainties: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['title', 'body', 'uncertainties'],
        },
      });
      return contentWriterAgent.outputSchema.parse({
        ...res.data,
        status: 'brouillon',
      });
    } catch {
      // Fall back to deterministic template
    }
  }

  return contentWriterAgent.outputSchema.parse({
    title: input.title,
    body: `[BROUILLON À VALIDER — ${input.language.toUpperCase()}]\n\nVous recherchez « ${input.keyword} » à ${input.city} ? Notre équipe locale vous accompagne avec une approche transparente, adaptée aux attentes des clients marocains.\n\nPoints clés à personnaliser par le rédacteur :\n- Exemples réels de réalisations à ${input.city}\n- Coordonnées exactes et horaires d’ouverture\n- Bouton de contact WhatsApp et formulaire de devis.`,
    status: 'brouillon',
    uncertainties: [
      isGeminiConfigured()
        ? 'Brouillon généré par gabarit de secours.'
        : 'Mode MOCK : GEMINI_API_KEY non configurée.',
    ],
  });
}
