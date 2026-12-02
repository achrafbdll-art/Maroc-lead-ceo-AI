import { z } from 'zod';
import { DEFAULT_CITIES } from '../../config/defaults.ts';
import { isGeminiConfigured, searchWithGrounding } from '../services/gemini.ts';
import { searchGooglePlacesText } from '../services/places.ts';
import { getAgentModel, type AgentDefinition } from './base.ts';

export const ProspectCandidateSchema = z.object({
  company_name: z.string(),
  sector: z.string(),
  city: z.string(),
  address: z.string().nullable(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  google_place_id: z.string().nullable(),
  rating: z.number().nullable(),
  user_rating_count: z.number().nullable(),
  website: z.string().nullable(),
  professional_phone: z.string().nullable(),
  professional_email: z.string().nullable(),
  public_source_url: z.string(),
  collection_date: z.string(),
  source_kind: z.enum(['google_places', 'search_grounding', 'mock']),
});

export const Agent1InputSchema = z.object({
  city: z.string(),
  sector: z.string(),
  keywords: z.string().default(''),
  maxResults: z.number().int().min(1).max(20).default(10),
  useGooglePlaces: z.boolean().default(true),
  placesQueryHint: z.string().optional(),
});

export const Agent1OutputSchema = z.object({
  candidates: z.array(ProspectCandidateSchema),
  mode: z.enum(['google_places', 'gemini_grounding', 'mock']),
  uncertainties: z.array(z.string()),
});

export type Agent1Input = z.infer<typeof Agent1InputSchema>;
export type Agent1Output = z.infer<typeof Agent1OutputSchema>;

export const prospectResearcherAgent: AgentDefinition<typeof Agent1InputSchema, typeof Agent1OutputSchema> = {
  id: 'prospect-researcher',
  agentNumber: 1,
  name: 'Chercheur de prospects',
  modelTier: 'worker',
  allowedTools: ['google_places_api_new', 'google_search_grounding'],
  limits: { timeoutMs: 25000, maxRetries: 2, rateLimitPerMinute: 20 },
  systemInstruction:
    'Tu es un chercheur B2B au Maroc. RÈGLE ANTI-HALLUCINATION : n’invente jamais un téléphone, email, site ou avis. Si absent -> null. Chaque fiche doit contenir public_source_url et collection_date.',
  inputSchema: Agent1InputSchema,
  outputSchema: Agent1OutputSchema,
};

export async function runProspectResearcher(rawInput: Agent1Input): Promise<Agent1Output> {
  const input = prospectResearcherAgent.inputSchema.parse(rawInput);
  const now = new Date().toISOString();
  const uncertainties: string[] = [];

  if (input.useGooglePlaces) {
    const queryText = [input.keywords || input.placesQueryHint || input.sector, input.city]
      .filter(Boolean)
      .join(' ');
    const placesRes = await searchGooglePlacesText({
      textQuery: queryText,
      city: input.city,
      languageCode: 'fr',
      regionCode: 'MA',
      pageSize: Math.min(20, input.maxResults),
    });

    if (placesRes.mode === 'google_places_api' && placesRes.places.length > 0) {
      const candidates = placesRes.places.slice(0, input.maxResults).map((p) => ({
        company_name: p.companyName,
        sector: input.sector,
        city: p.city || input.city,
        address: p.formattedAddress,
        lat: p.lat,
        lng: p.lng,
        google_place_id: p.googlePlaceId,
        rating: p.rating,
        user_rating_count: p.userRatingCount,
        website: p.website,
        professional_phone: p.phone,
        professional_email: null, // Google Places API does not provide emails; never hallucinate
        public_source_url: p.googleMapsUri,
        collection_date: now,
        source_kind: 'google_places' as const,
      }));

      uncertainties.push(
        'Google Places API (New) ne fournit pas d’adresse email publique : le champ email reste null jusqu’à vérification sur le site officiel.'
      );

      return prospectResearcherAgent.outputSchema.parse({
        candidates,
        mode: 'google_places',
        uncertainties,
      });
    }

    if (placesRes.errorCode === 'QUOTA_EXCEEDED') {
      throw new Error(`GMP_QUOTA_EXCEEDED:${placesRes.errorMessage}`);
    }
    if (placesRes.errorMessage) {
      uncertainties.push(`Google Places API : ${placesRes.errorMessage}`);
    }
  }

  // Fallback to Gemini Google Search Grounding if configured
  if (isGeminiConfigured()) {
    try {
      const prompt = `Trouve jusqu'à ${Math.min(8, input.maxResults)} entreprises publiques réelles dans le secteur "${input.sector}" à "${input.city}" (Maroc). Mots-clés: ${input.keywords || input.sector}. Retourne uniquement des entreprises vérifiables avec leur URL source publique. N'invente aucune coordonnée manquante.`;
      const grounded = await searchWithGrounding({
        model: getAgentModel(prospectResearcherAgent),
        systemInstruction: prospectResearcherAgent.systemInstruction,
        prompt,
      });

      const cityCoords = DEFAULT_CITIES.find((c) => c.name.toLowerCase() === input.city.toLowerCase());
      const candidates = grounded.sources.slice(0, input.maxResults).map((src, idx) => ({
        company_name: src.title.split('|')[0].split('-')[0].trim() || `Entreprise ${idx + 1} (${input.city})`,
        sector: input.sector,
        city: input.city,
        address: null,
        lat: cityCoords ? cityCoords.lat + (idx * 0.004 - 0.006) : null,
        lng: cityCoords ? cityCoords.lng + (idx * 0.004 - 0.006) : null,
        google_place_id: null,
        rating: null,
        user_rating_count: null,
        website: src.uri.startsWith('http') ? src.uri : null,
        professional_phone: null,
        professional_email: null,
        public_source_url: src.uri,
        collection_date: now,
        source_kind: 'search_grounding' as const,
      }));

      if (candidates.length > 0) {
        uncertainties.push('Résultats issus de Google Search Grounding : téléphones et emails à confirmer par vérification humaine.');
        return prospectResearcherAgent.outputSchema.parse({
          candidates,
          mode: 'gemini_grounding',
          uncertainties,
        });
      }
    } catch (err) {
      uncertainties.push(`Search Grounding indisponible : ${err instanceof Error ? err.message : 'erreur'}`);
    }
  }

  // Explicit MOCK simulation when neither Places nor Gemini produces results
  const cityObj = DEFAULT_CITIES.find((c) => c.name.toLowerCase() === input.city.toLowerCase()) || DEFAULT_CITIES[0];
  const count = Math.min(4, input.maxResults);
  const mockCandidates = Array.from({ length: count }).map((_, idx) => ({
    company_name: `${input.sector.split('&')[0].trim()} ${input.city} Exemple ${idx + 1} [DÉMO]`,
    sector: input.sector,
    city: input.city,
    address: `Quartier Centre ${idx + 1}, ${input.city}`,
    lat: Number((cityObj.lat + (idx - 1.5) * 0.008).toFixed(5)),
    lng: Number((cityObj.lng + (idx - 1.5) * 0.007).toFixed(5)),
    google_place_id: null,
    rating: idx % 2 === 0 ? 4.2 : null,
    user_rating_count: idx % 2 === 0 ? 10 + idx * 3 : null,
    website: idx % 2 === 0 ? null : `https://exemple-${idx + 1}-demo.ma`,
    professional_phone: idx % 3 === 0 ? null : `+212 522 00 11 2${idx}`,
    professional_email: null,
    public_source_url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${input.sector} ${input.city}`)}`,
    collection_date: now,
    source_kind: 'mock' as const,
  }));

  uncertainties.push('Mode MOCK activé : aucune clé API live disponible ou aucun résultat retourné — données de démonstration uniquement.');
  return prospectResearcherAgent.outputSchema.parse({
    candidates: mockCandidates,
    mode: 'mock',
    uncertainties,
  });
}
