import { z } from 'zod';
import type { AgentDefinition } from './base.ts';

export const Agent8InputSchema = z.object({
  sector: z.string(),
  city: z.string(),
});

export const Agent8OutputSchema = z.object({
  legitimateActions: z.array(
    z.object({
      category: z.enum(['Annuaire professionnel', 'Partenariat local', 'Étude de cas', 'Presse & Événements']),
      title: z.string(),
      description: z.string(),
    })
  ),
  uncertainties: z.array(z.string()),
});

export type Agent8Input = z.infer<typeof Agent8InputSchema>;
export type Agent8Output = z.infer<typeof Agent8OutputSchema>;

export const ethicalPopularityAgent: AgentDefinition<typeof Agent8InputSchema, typeof Agent8OutputSchema> = {
  id: 'ethical-popularity',
  agentNumber: 8,
  name: 'Popularité légitime',
  modelTier: 'worker',
  allowedTools: [],
  limits: { timeoutMs: 15000, maxRetries: 1, rateLimitPerMinute: 20 },
  systemInstruction:
    'Propose exclusivement des actions d’autorité légitimes au Maroc (chambres de commerce, annuaires sectoriels sérieux, études de cas, partenariats). Zéro spam, zéro achat de liens.',
  inputSchema: Agent8InputSchema,
  outputSchema: Agent8OutputSchema,
};

export async function runEthicalPopularity(rawInput: Agent8Input): Promise<Agent8Output> {
  const input = ethicalPopularityAgent.inputSchema.parse(rawInput);

  return ethicalPopularityAgent.outputSchema.parse({
    legitimateActions: [
      {
        category: 'Annuaire professionnel',
        title: `Inscriptions cohérentes (NAP) à ${input.city}`,
        description: `Vérifier l'exactitude du nom, adresse et téléphone +212 sur les annuaires professionnels marocains fiables et la Chambre de Commerce locale.`,
      },
      {
        category: 'Étude de cas',
        title: `Publication d’un cas client réel (${input.sector})`,
        description: `Rédiger une étude de cas détaillée avec chiffres vérifiés auprès d’un client consentant à ${input.city}.`,
      },
      {
        category: 'Partenariat local',
        title: 'Co-création de guides avec acteurs complémentaires',
        description: `Nouer des partenariats éditoriaux avec des prestataires non concurrents de la région de ${input.city}.`,
      },
      {
        category: 'Presse & Événements',
        title: 'Tribunes sectorielles & événements professionnels Maroc',
        description: 'Participer à des salons ou webinaires sectoriels générant des mentions éditoriales naturelles.',
      },
    ],
    uncertainties: ['La validation finale de chaque partenariat reste soumise à l’accord commercial du client.'],
  });
}
