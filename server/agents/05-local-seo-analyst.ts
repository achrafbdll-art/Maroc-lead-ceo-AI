import { Type } from '@google/genai';
import { z } from 'zod';
import { LanguageSchema, SeoRecommendationSchema } from '../../shared/schemas.ts';
import { generateStructuredJson, isGeminiConfigured } from '../services/gemini.ts';
import { getAgentModel, type AgentDefinition } from './base.ts';

export const Agent5InputSchema = z.object({
  url: z.string().optional().default(''),
  keyword: z.string(),
  city: z.string(),
  language: LanguageSchema.default('fr'),
  competitors: z.string().optional().default(''),
  objectives: z.string().optional().default('Générer des appels et devis locaux'),
});

export const Agent5OutputSchema = SeoRecommendationSchema;

export type Agent5Input = z.infer<typeof Agent5InputSchema>;
export type Agent5Output = z.infer<typeof Agent5OutputSchema>;

export const localSeoAnalystAgent: AgentDefinition<typeof Agent5InputSchema, typeof Agent5OutputSchema> = {
  id: 'local-seo-analyst',
  agentNumber: 5,
  name: 'Analyste SEO local',
  modelTier: 'worker',
  allowedTools: ['google_search_grounding'],
  limits: { timeoutMs: 25000, maxRetries: 2, rateLimitPerMinute: 20 },
  systemInstruction:
    'Tu es un expert SEO local au Maroc (FR/AR/darija). Propose uniquement des actions 100% conformes (pas de faux avis, pas de spam de liens, pas de pages satellites dupliquées).',
  inputSchema: Agent5InputSchema,
  outputSchema: Agent5OutputSchema,
};

export async function runLocalSeoAnalyst(rawInput: Agent5Input): Promise<Agent5Output> {
  const input = localSeoAnalystAgent.inputSchema.parse(rawInput);

  if (isGeminiConfigured()) {
    try {
      const prompt = `Analyse SEO local Maroc pour :
- Mot-clé principal : "${input.keyword}"
- Ville : "${input.city}"
- Langue souhaitée : "${input.language}"
- URL actuelle : "${input.url || 'aucune'}"
- Concurrents mentionnés : "${input.competitors || 'non précisés'}"
- Objectif : "${input.objectives}"
Produis une recommandation SEO structurée, réaliste et 100% éthique (White-Hat).`;

      const res = await generateStructuredJson<Omit<Agent5Output, 'id'>>({
        model: getAgentModel(localSeoAnalystAgent),
        systemInstruction: localSeoAnalystAgent.systemInstruction,
        prompt,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            keyword: { type: Type.STRING },
            city: { type: Type.STRING },
            language: { type: Type.STRING },
            search_intent: { type: Type.STRING },
            priority: { type: Type.STRING },
            recommended_page: { type: Type.STRING },
            secondary_keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            content_outline: { type: Type.ARRAY, items: { type: Type.STRING } },
            technical_actions: { type: Type.ARRAY, items: { type: Type.STRING } },
            local_seo_actions: { type: Type.ARRAY, items: { type: Type.STRING } },
            gbp_actions: { type: Type.ARRAY, items: { type: Type.STRING } },
            human_review_required: { type: Type.BOOLEAN },
            uncertainties: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            'keyword',
            'city',
            'language',
            'search_intent',
            'priority',
            'recommended_page',
            'secondary_keywords',
            'content_outline',
            'technical_actions',
            'local_seo_actions',
            'gbp_actions',
            'human_review_required',
            'uncertainties',
          ],
        },
      });

      const normalizedPriority = ['haute', 'moyenne', 'basse'].includes(res.data.priority)
        ? (res.data.priority as 'haute' | 'moyenne' | 'basse')
        : 'haute';

      return localSeoAnalystAgent.outputSchema.parse({
        ...res.data,
        language: input.language,
        priority: normalizedPriority,
        human_review_required: true,
      });
    } catch {
      // Fall through to deterministic structured template with explicit uncertainty
    }
  }

  const slug = input.keyword
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const secondaryByLang =
    input.language === 'ar'
      ? [`${input.keyword} الدار البيضاء`, `أفضل ${input.keyword} ${input.city}`, `أسعار ${input.keyword}`]
      : input.language === 'darija'
      ? [`${input.keyword} f ${input.city}`, `ahsan ${input.keyword} ${input.city}`, `taman ${input.keyword} maroc`]
      : [`${input.keyword} prix ${input.city}`, `meilleur ${input.keyword}`, `${input.keyword} devis gratuit`];

  return localSeoAnalystAgent.outputSchema.parse({
    keyword: input.keyword,
    city: input.city,
    language: input.language,
    search_intent: `Transactionnelle locale à ${input.city} (${input.objectives})`,
    priority: 'haute',
    recommended_page: `/${slug || 'service-local'}-${input.city.toLowerCase()}`,
    secondary_keywords: secondaryByLang,
    content_outline: [
      `H1 : ${input.keyword} à ${input.city} — Accompagnement sur mesure`,
      `H2 : Pourquoi choisir un prestataire local à ${input.city} ?`,
      `H2 : Méthodologie, délais et transparence tarifaire (MAD)`,
      `H2 : Études de cas locales & prise de rendez-vous WhatsApp`,
      `H2 : Questions fréquentes (${input.keyword})`,
    ],
    technical_actions: [
      'Optimiser Core Web Vitals mobile (LCP < 2.5s) et balisage Hn unique',
      'Implémenter Schema.org LocalBusiness avec adresse et téléphone +212',
      'Ajouter boutons d’action visibles (Téléphone cliquable + WhatsApp)',
    ],
    local_seo_actions: [
      `Créer une page pilier dédiée et unique pour ${input.city} (zéro duplication)`,
      'Obtenir des citations cohérentes (NAP) sur annuaires professionnels marocains fiables',
      'Publier des retours clients authentiques et études de cas géolocalisées',
    ],
    gbp_actions: [
      `Compléter la catégorie principale et les zones desservies autour de ${input.city}`,
      'Publier des photos réelles d’équipe et des Google Posts hebdomadaires',
      'Solliciter de vrais avis clients après prestation (sans aucune incitation frauduleuse)',
    ],
    human_review_required: true,
    uncertainties: [
      isGeminiConfigured()
        ? 'Analyse générée via modèle local de repli suite à une erreur temporaire.'
        : 'Mode MOCK : GEMINI_API_KEY non configurée — structure générée par gabarit expert Maroc.',
    ],
  });
}
