import { z } from 'zod';
import type { GscMetricEntry } from '../../shared/types.ts';
import type { AgentDefinition } from './base.ts';

export const Agent9InputSchema = z.object({
  metrics: z.array(
    z.object({
      city: z.string(),
      keyword: z.string(),
      date: z.string(),
      impressions: z.number(),
      clicks: z.number(),
      ctr: z.number(),
      position: z.number(),
      conversions: z.number(),
    })
  ),
});

export const Agent9OutputSchema = z.object({
  totalImpressions: z.number(),
  totalClicks: z.number(),
  avgPosition: z.number(),
  totalConversions: z.number(),
  topCities: z.array(z.object({ city: z.string(), clicks: z.number(), conversions: z.number() })),
  uncertainties: z.array(z.string()),
});

export type Agent9Input = z.infer<typeof Agent9InputSchema>;
export type Agent9Output = z.infer<typeof Agent9OutputSchema>;

export const seoTrackerAgent: AgentDefinition<typeof Agent9InputSchema, typeof Agent9OutputSchema> = {
  id: 'seo-tracker',
  agentNumber: 9,
  name: 'Suivi SEO',
  modelTier: 'cheap',
  allowedTools: ['gsc_api', 'ga4_api', 'csv_importer'],
  limits: { timeoutMs: 10000, maxRetries: 1, rateLimitPerMinute: 40 },
  systemInstruction: 'Agrège les métriques Search Console / GA4 / CSV par ville et mot-clé sans extrapolation.',
  inputSchema: Agent9InputSchema,
  outputSchema: Agent9OutputSchema,
};

export async function runSeoTracker(metrics: GscMetricEntry[]): Promise<Agent9Output> {
  const input = seoTrackerAgent.inputSchema.parse({ metrics });
  const totalImpressions = input.metrics.reduce((s, m) => s + m.impressions, 0);
  const totalClicks = input.metrics.reduce((s, m) => s + m.clicks, 0);
  const totalConversions = input.metrics.reduce((s, m) => s + m.conversions, 0);
  const avgPosition =
    input.metrics.length > 0
      ? Number((input.metrics.reduce((s, m) => s + m.position, 0) / input.metrics.length).toFixed(1))
      : 0;

  const byCity: Record<string, { clicks: number; conversions: number }> = {};
  for (const m of input.metrics) {
    if (!byCity[m.city]) byCity[m.city] = { clicks: 0, conversions: 0 };
    byCity[m.city].clicks += m.clicks;
    byCity[m.city].conversions += m.conversions;
  }

  const topCities = Object.entries(byCity)
    .map(([city, vals]) => ({ city, ...vals }))
    .sort((a, b) => b.clicks - a.clicks);

  const hasLiveGsc = Boolean(process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET);
  return seoTrackerAgent.outputSchema.parse({
    totalImpressions,
    totalClicks,
    avgPosition,
    totalConversions,
    topCities,
    uncertainties: hasLiveGsc
      ? []
      : ['Données issues des exports CSV ou du jeu MOCK (OAuth Search Console / GA4 non configuré).'],
  });
}
