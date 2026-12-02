import { z } from 'zod';

export const PROSPECT_STATUSES = [
  'nouveau',
  'à vérifier',
  'validé',
  'message préparé',
  'contacté manuellement',
  'réponse reçue',
  'intéressé',
  'non intéressé',
  'ne plus contacter',
] as const;

export const ProspectStatusSchema = z.enum(PROSPECT_STATUSES);

export const WebsiteQualitySchema = z.enum(['faible', 'moyenne', 'bonne', 'inconnue']);
export const ConfidenceLevelSchema = z.enum(['élevé', 'moyen', 'faible']);
export const LanguageSchema = z.enum(['fr', 'ar', 'darija']);

export const ScoreBreakdownItemSchema = z.object({
  key: z.string(),
  label: z.string(),
  points: z.number().min(0),
  maxPoints: z.number().min(1),
  evidence: z.string(),
  uncertain: z.boolean().default(false),
});

export const ProspectHistoryEntrySchema = z.object({
  id: z.string(),
  prospectId: z.string(),
  action: z.string(),
  previousStatus: z.string().nullable(),
  newStatus: z.string().nullable(),
  note: z.string().nullable(),
  actor: z.string(),
  createdAt: z.string(),
});

export const ProspectSchema = z.object({
  id: z.string(),
  company_name: z.string().min(1),
  sector: z.string().min(1),
  city: z.string().min(1),
  country: z.string().default('Maroc'),
  address: z.string().nullable().default(null),
  lat: z.number().nullable().default(null),
  lng: z.number().nullable().default(null),
  google_place_id: z.string().nullable().default(null),
  rating: z.number().nullable().default(null),
  user_rating_count: z.number().nullable().default(null),
  website: z.string().nullable(),
  professional_phone: z.string().nullable(),
  professional_email: z.string().nullable(),
  public_source_url: z.string().min(1),
  collection_date: z.string(),
  has_website: z.boolean(),
  website_quality: WebsiteQualitySchema,
  commercial_score: z.number().min(0).max(100),
  score_breakdown: z.array(ScoreBreakdownItemSchema),
  confidence_score: z.number().min(0).max(100),
  confidence_level: ConfidenceLevelSchema,
  detected_needs: z.array(z.string()),
  recommended_service: z.string(),
  personalized_message: z.string(),
  status: ProspectStatusSchema,
  requires_human_verification: z.boolean(),
  do_not_contact: z.boolean(),
  is_demo: z.boolean().default(false),
  uncertainties: z.array(z.string()).default([]),
  history: z.array(ProspectHistoryEntrySchema).default([]),
});

export const AuditReportSchema = z.object({
  id: z.string(),
  prospectId: z.string(),
  url: z.string().nullable(),
  sourceMode: z.enum(['pagespeed_api', 'html_fetch', 'mock']),
  performanceMobile: z.number().nullable(),
  performanceDesktop: z.number().nullable(),
  seoScore: z.number().nullable(),
  hasHttps: z.boolean().nullable(),
  isMobileFriendly: z.boolean().nullable(),
  hasContactForm: z.boolean().nullable(),
  hasWhatsappLink: z.boolean().nullable(),
  titleTag: z.string().nullable(),
  metaDescription: z.string().nullable(),
  issues: z.array(z.string()),
  recommendations: z.array(z.string()),
  uncertainties: z.array(z.string()),
  analyzedAt: z.string(),
});

export const SeoRecommendationSchema = z.object({
  id: z.string().optional(),
  keyword: z.string().min(1),
  city: z.string().min(1),
  language: LanguageSchema,
  search_intent: z.string(),
  priority: z.enum(['haute', 'moyenne', 'basse']),
  recommended_page: z.string(),
  secondary_keywords: z.array(z.string()),
  content_outline: z.array(z.string()),
  technical_actions: z.array(z.string()),
  local_seo_actions: z.array(z.string()),
  gbp_actions: z.array(z.string()).default([]),
  human_review_required: z.boolean().default(true),
  uncertainties: z.array(z.string()).default([]),
});

export const OutreachMessagesSchema = z.object({
  email: z.string(),
  whatsapp: z.string(),
  linkedin: z.string(),
  uncertainties: z.array(z.string()).default([]),
});

export const ApprovalActionTypeSchema = z.enum([
  'publication_contenu',
  'export_prospects',
  'campagne_prospection',
  'modification_site',
  'envoi_manuel',
  'validation_prospect',
]);

export const ApprovalStatusSchema = z.enum(['pending', 'approved', 'modified', 'rejected']);

export const ApprovalItemSchema = z.object({
  id: z.string(),
  prospectId: z.string().nullable(),
  actionType: ApprovalActionTypeSchema,
  title: z.string(),
  summary: z.string(),
  payload: z.record(z.string(), z.unknown()),
  status: ApprovalStatusSchema,
  reviewerNote: z.string().nullable(),
  createdAt: z.string(),
  decidedAt: z.string().nullable(),
});

export const SearchJobInputSchema = z.object({
  city: z.string().min(1, 'La ville est obligatoire'),
  sector: z.string().min(1, 'Le secteur est obligatoire'),
  keywords: z.string().default(''),
  language: LanguageSchema.default('fr'),
  maxResults: z.number().int().min(1).max(30).default(10),
  minScore: z.number().int().min(0).max(100).default(40),
  priority: z.enum(['haute', 'moyenne', 'basse']).default('haute'),
  useGooglePlaces: z.boolean().default(true),
});

export const PlacesSearchInputSchema = z.object({
  textQuery: z.string().min(2),
  city: z.string().optional(),
  languageCode: z.string().default('fr'),
  regionCode: z.string().default('MA'),
  pageSize: z.number().int().min(1).max(20).default(12),
});

export const SeoAnalysisInputSchema = z.object({
  url: z.string().optional().default(''),
  keyword: z.string().min(2, 'Le mot-clé est obligatoire'),
  city: z.string().min(2, 'La ville est obligatoire'),
  language: LanguageSchema.default('fr'),
  competitors: z.string().optional().default(''),
  objectives: z.string().optional().default('Générer des appels et demandes de devis locaux'),
});

export const ProspectPatchSchema = z.object({
  status: ProspectStatusSchema.optional(),
  website: z.string().nullable().optional(),
  professional_phone: z.string().nullable().optional(),
  professional_email: z.string().nullable().optional(),
  personalized_message: z.string().optional(),
  requires_human_verification: z.boolean().optional(),
  do_not_contact: z.boolean().optional(),
  note: z.string().optional(),
});

export const ApprovalDecisionSchema = z.object({
  decision: z.enum(['approved', 'modified', 'rejected']),
  reviewerNote: z.string().optional(),
  modifiedPayload: z.record(z.string(), z.unknown()).optional(),
});

export const QaVerdictSchema = z.object({
  verdict: z.enum(['approuvé', 'à corriger', 'rejeté']),
  confidence: z.number().min(0).max(100),
  violations: z.array(z.string()),
  uncertainties: z.array(z.string()),
});
