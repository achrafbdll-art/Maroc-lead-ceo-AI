import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';

// 1. prospects
export const prospects = sqliteTable('prospects', {
  id: text('id').primaryKey(),
  companyName: text('company_name').notNull(),
  sector: text('sector').notNull(),
  city: text('city').notNull(),
  country: text('country').notNull().default('Maroc'),
  address: text('address'),
  lat: real('lat'),
  lng: real('lng'),
  googlePlaceId: text('google_place_id'),
  rating: real('rating'),
  userRatingCount: integer('user_rating_count'),
  website: text('website'),
  professionalPhone: text('professional_phone'),
  professionalEmail: text('professional_email'),
  publicSourceUrl: text('public_source_url').notNull(),
  collectionDate: text('collection_date').notNull(),
  hasWebsite: integer('has_website', { mode: 'boolean' }).notNull().default(false),
  websiteQuality: text('website_quality').notNull().default('inconnue'),
  commercialScore: integer('commercial_score').notNull().default(0),
  scoreBreakdownJson: text('score_breakdown_json').notNull().default('[]'),
  confidenceScore: integer('confidence_score').notNull().default(50),
  confidenceLevel: text('confidence_level').notNull().default('moyen'),
  detectedNeedsJson: text('detected_needs_json').notNull().default('[]'),
  recommendedService: text('recommended_service').notNull().default(''),
  personalizedMessage: text('personalized_message').notNull().default(''),
  status: text('status').notNull().default('nouveau'),
  requiresHumanVerification: integer('requires_human_verification', { mode: 'boolean' }).notNull().default(true),
  doNotContact: integer('do_not_contact', { mode: 'boolean' }).notNull().default(false),
  isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
  uncertaintiesJson: text('uncertainties_json').notNull().default('[]'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// 2. prospect_history
export const prospectHistory = sqliteTable('prospect_history', {
  id: text('id').primaryKey(),
  prospectId: text('prospect_id').notNull(),
  action: text('action').notNull(),
  previousStatus: text('previous_status'),
  newStatus: text('new_status'),
  note: text('note'),
  actor: text('actor').notNull().default('system'),
  createdAt: text('created_at').notNull(),
});

// 3. audits
export const audits = sqliteTable('audits', {
  id: text('id').primaryKey(),
  prospectId: text('prospect_id').notNull(),
  url: text('url'),
  sourceMode: text('source_mode').notNull().default('mock'),
  performanceMobile: integer('performance_mobile'),
  performanceDesktop: integer('performance_desktop'),
  seoScore: integer('seo_score'),
  hasHttps: integer('has_https', { mode: 'boolean' }),
  isMobileFriendly: integer('is_mobile_friendly', { mode: 'boolean' }),
  hasContactForm: integer('has_contact_form', { mode: 'boolean' }),
  hasWhatsappLink: integer('has_whatsapp_link', { mode: 'boolean' }),
  titleTag: text('title_tag'),
  metaDescription: text('meta_description'),
  issuesJson: text('issues_json').notNull().default('[]'),
  recommendationsJson: text('recommendations_json').notNull().default('[]'),
  uncertaintiesJson: text('uncertainties_json').notNull().default('[]'),
  analyzedAt: text('analyzed_at').notNull(),
});

// 4. seo_recommendations
export const seoRecommendations = sqliteTable('seo_recommendations', {
  id: text('id').primaryKey(),
  prospectId: text('prospect_id'),
  url: text('url'),
  keyword: text('keyword').notNull(),
  city: text('city').notNull(),
  language: text('language').notNull().default('fr'),
  searchIntent: text('search_intent').notNull(),
  priority: text('priority').notNull().default('haute'),
  recommendedPage: text('recommended_page').notNull(),
  secondaryKeywordsJson: text('secondary_keywords_json').notNull().default('[]'),
  contentOutlineJson: text('content_outline_json').notNull().default('[]'),
  technicalActionsJson: text('technical_actions_json').notNull().default('[]'),
  localSeoActionsJson: text('local_seo_actions_json').notNull().default('[]'),
  gbpActionsJson: text('gbp_actions_json').notNull().default('[]'),
  humanReviewRequired: integer('human_review_required', { mode: 'boolean' }).notNull().default(true),
  uncertaintiesJson: text('uncertainties_json').notNull().default('[]'),
  createdAt: text('created_at').notNull(),
});

// 5. content_drafts
export const contentDrafts = sqliteTable('content_drafts', {
  id: text('id').primaryKey(),
  prospectId: text('prospect_id'),
  title: text('title').notNull(),
  channel: text('channel').notNull(), // 'page_locale' | 'article_blog' | 'post_gbp'
  language: text('language').notNull().default('fr'),
  body: text('body').notNull(),
  status: text('status').notNull().default('brouillon'),
  uncertaintiesJson: text('uncertainties_json').notNull().default('[]'),
  createdAt: text('created_at').notNull(),
});

// 6. messages
export const messages = sqliteTable('messages', {
  id: text('id').primaryKey(),
  prospectId: text('prospect_id').notNull(),
  channel: text('channel').notNull(), // 'email' | 'whatsapp' | 'linkedin'
  subject: text('subject'),
  body: text('body').notNull(),
  status: text('status').notNull().default('brouillon'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// 7. approvals
export const approvals = sqliteTable('approvals', {
  id: text('id').primaryKey(),
  prospectId: text('prospect_id'),
  actionType: text('action_type').notNull(),
  title: text('title').notNull(),
  summary: text('summary').notNull(),
  payloadJson: text('payload_json').notNull().default('{}'),
  status: text('status').notNull().default('pending'),
  reviewerNote: text('reviewer_note'),
  createdAt: text('created_at').notNull(),
  decidedAt: text('decided_at'),
});

// 8. jobs
export const jobs = sqliteTable('jobs', {
  id: text('id').primaryKey(),
  type: text('type').notNull(),
  status: text('status').notNull().default('pending'),
  progressPercent: integer('progress_percent').notNull().default(0),
  inputJson: text('input_json').notNull().default('{}'),
  stepsJson: text('steps_json').notNull().default('[]'),
  decisionsJson: text('decisions_json').notNull().default('[]'),
  uncertaintiesJson: text('uncertainties_json').notNull().default('[]'),
  tokenUsageJson: text('token_usage_json').notNull().default('{}'),
  resultSummary: text('result_summary'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// 9. job_logs
export const jobLogs = sqliteTable('job_logs', {
  id: text('id').primaryKey(),
  jobId: text('job_id').notNull(),
  level: text('level').notNull().default('info'),
  agentName: text('agent_name').notNull(),
  message: text('message').notNull(),
  durationMs: integer('duration_ms'),
  createdAt: text('created_at').notNull(),
});

// 10. keywords
export const keywords = sqliteTable('keywords', {
  id: text('id').primaryKey(),
  keyword: text('keyword').notNull(),
  city: text('city').notNull(),
  language: text('language').notNull().default('fr'),
  createdAt: text('created_at').notNull(),
});

// 11. cities
export const cities = sqliteTable('cities', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  region: text('region').notNull().default('Maroc'),
  lat: real('lat').notNull().default(33.5731),
  lng: real('lng').notNull().default(-7.5898),
});

// 12. sectors
export const sectors = sqliteTable('sectors', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  highInterest: integer('high_interest', { mode: 'boolean' }).notNull().default(false),
  placesQueryHint: text('places_query_hint').notNull().default(''),
});

// 13. suppression_list
export const suppressionList = sqliteTable('suppression_list', {
  id: text('id').primaryKey(),
  companyName: text('company_name'),
  normalizedName: text('normalized_name'),
  normalizedDomain: text('normalized_domain'),
  normalizedPhone: text('normalized_phone'),
  normalizedEmail: text('normalized_email'),
  reason: text('reason').notNull(),
  createdAt: text('created_at').notNull(),
});

// 14. gsc_metrics
export const gscMetrics = sqliteTable('gsc_metrics', {
  id: text('id').primaryKey(),
  city: text('city').notNull(),
  keyword: text('keyword').notNull(),
  date: text('date').notNull(),
  impressions: integer('impressions').notNull().default(0),
  clicks: integer('clicks').notNull().default(0),
  ctr: real('ctr').notNull().default(0),
  position: real('position').notNull().default(0),
  conversions: integer('conversions').notNull().default(0),
  source: text('source').notNull().default('mock'),
});
