import crypto from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { Router } from 'express';
import { DEFAULT_AGENCY_NAME } from '../../config/defaults.ts';
import { MODELS } from '../../config/models.ts';
import { db } from '../../db/index.ts';
import {
  approvals,
  audits,
  cities,
  contentDrafts,
  gscMetrics,
  jobLogs,
  jobs,
  keywords,
  messages,
  prospectHistory,
  prospects,
  sectors,
  seoRecommendations,
  suppressionList,
} from '../../db/schema.ts';
import {
  ApprovalDecisionSchema,
  PlacesSearchInputSchema,
  ProspectPatchSchema,
  SearchJobInputSchema,
  SeoAnalysisInputSchema,
} from '../../shared/schemas.ts';
import type { IntegrationStatus, Prospect } from '../../shared/types.ts';
import { runLocalSeoAnalyst } from '../agents/05-local-seo-analyst.ts';
import { runContentWriter } from '../agents/06-content-writer.ts';
import { runOutreachDrafter } from '../agents/07-outreach-drafter.ts';
import { runEthicalPopularity } from '../agents/08-ethical-popularity.ts';
import { runSeoTracker } from '../agents/09-seo-tracker.ts';
import { containsBlackHatDirective, runQaCompliance } from '../agents/10-qa-compliance.ts';
import {
  enqueueSearchOrchestration,
  isServerlessEnvironment,
  runSearchOrchestrationNow,
} from '../orchestrator/orchestrator.ts';
import { computeCommercialScore } from '../orchestrator/scoringEngine.ts';
import { exportProspectsToCsv, parseCsvLine } from '../services/csv.ts';
import {
  findDuplicateMatch,
  isCandidateSuppressed,
  normalizeCompanyName,
  normalizeDomain,
  normalizeMoroccanPhone,
} from '../services/deduplication.ts';
import { isGeminiConfigured } from '../services/gemini.ts';
import { auditPublicWebsite, isPageSpeedConfigured } from '../services/pagespeed.ts';
import { getGoogleMapsServerKey, searchGooglePlacesText } from '../services/places.ts';

export const apiRouter = Router();

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapProspectRow(row: typeof prospects.$inferSelect): Prospect {
  const historyRows = db
    .select()
    .from(prospectHistory)
    .where(eq(prospectHistory.prospectId, row.id))
    .orderBy(desc(prospectHistory.createdAt))
    .all();

  return {
    id: row.id,
    company_name: row.companyName,
    sector: row.sector,
    city: row.city,
    country: row.country,
    address: row.address,
    lat: row.lat,
    lng: row.lng,
    google_place_id: row.googlePlaceId,
    rating: row.rating,
    user_rating_count: row.userRatingCount,
    website: row.website,
    professional_phone: row.professionalPhone,
    professional_email: row.professionalEmail,
    public_source_url: row.publicSourceUrl,
    collection_date: row.collectionDate,
    has_website: row.hasWebsite,
    website_quality: row.websiteQuality as Prospect['website_quality'],
    commercial_score: row.commercialScore,
    score_breakdown: safeJsonParse(row.scoreBreakdownJson, []),
    confidence_score: row.confidenceScore,
    confidence_level: row.confidenceLevel as Prospect['confidence_level'],
    detected_needs: safeJsonParse(row.detectedNeedsJson, []),
    recommended_service: row.recommendedService,
    personalized_message: row.personalizedMessage,
    status: row.status as Prospect['status'],
    requires_human_verification: row.requiresHumanVerification,
    do_not_contact: row.doNotContact,
    is_demo: row.isDemo,
    uncertainties: safeJsonParse(row.uncertaintiesJson, []),
    history: historyRows.map((h) => ({
      id: h.id,
      prospectId: h.prospectId,
      action: h.action,
      previousStatus: h.previousStatus,
      newStatus: h.newStatus,
      note: h.note,
      actor: h.actor,
      createdAt: h.createdAt,
    })),
  };
}

// Integrations status (never exposes actual keys)
apiRouter.get('/integrations', (_req, res) => {
  const hasGemini = isGeminiConfigured();
  const hasMaps = Boolean(getGoogleMapsServerKey());
  const hasPageSpeed = isPageSpeedConfigured();
  const isRealEnvVal = (v?: string) => {
    const t = (v || '').trim();
    return Boolean(t && !/^(MY_|VOTRE_|CLE_|ID_|PLACEHOLDER|A_DEFINIR)/i.test(t));
  };
  const hasGoogleOAuth =
    isRealEnvVal(process.env.GOOGLE_OAUTH_CLIENT_ID) &&
    isRealEnvVal(process.env.GOOGLE_OAUTH_CLIENT_SECRET);

  const integrations: IntegrationStatus[] = [
    {
      id: 'google-maps-places',
      name: 'Google Maps Platform & Places API (New)',
      role: 'Carte interactive des prospects + recherche officielle d’entreprises publiques au Maroc',
      status: hasMaps ? 'OK' : 'NON CONFIGURÉ',
      details: hasMaps
        ? 'Clé Google Maps Platform active (carte interactive + Text Search Places API New).'
        : 'Aucune clé Google Maps configurée.',
      alternative: 'Import CSV manuel de prospects réels',
    },
    {
      id: 'gemini-api',
      name: 'Gemini API (@google/genai)',
      role: 'Orchestration multi-agents, structuration JSON, grounding et rédaction FR/AR/Darija',
      status: hasGemini ? 'OK' : 'MOCK',
      details: hasGemini
        ? `Clé serveur active (${MODELS.ORCHESTRATOR_MODEL} / ${MODELS.WORKER_MODEL}).`
        : 'GEMINI_API_KEY non configurée : les agents utilisent des gabarits déterministes MOCK.',
      alternative: 'Mode simulateur déterministe (MOCK)',
    },
    {
      id: 'pagespeed',
      name: 'PageSpeed Insights API',
      role: 'Audit Core Web Vitals mobile/desktop et SEO technique',
      status: hasPageSpeed ? 'OK' : 'MOCK',
      details: hasPageSpeed
        ? 'Clé PageSpeed Insights active.'
        : 'PAGESPEED_API_KEY absente : inspection HTML respectueuse de robots.txt + métriques MOCK.',
      alternative: 'Fetch HTML public + saisie manuelle',
    },
    {
      id: 'gsc',
      name: 'Google Search Console API (OAuth)',
      role: 'Impressions, clics, CTR et positions par ville/mot-clé',
      status: hasGoogleOAuth ? 'OK' : 'MOCK',
      details: hasGoogleOAuth
        ? 'OAuth configuré pour Search Console.'
        : 'OAuth non configuré : séries temporelles de démonstration MOCK + import CSV actif.',
      alternative: 'Import CSV export Search Console',
    },
    {
      id: 'ga4',
      name: 'Google Analytics 4 Data API (OAuth)',
      role: 'Suivi des conversions (appels, formulaires, clics WhatsApp)',
      status: hasGoogleOAuth ? 'OK' : 'MOCK',
      details: hasGoogleOAuth
        ? 'OAuth configuré pour GA4.'
        : 'OAuth non configuré : conversions simulées MOCK + import CSV.',
      alternative: 'Import CSV GA4',
    },
    {
      id: 'sheets',
      name: 'Google Sheets API',
      role: 'Import / export collaboratif de listes de prospects validés',
      status: hasGoogleOAuth ? 'OK' : 'NON CONFIGURÉ',
      details: hasGoogleOAuth
        ? 'Connecteur Google Sheets prêt.'
        : 'Utilisez l’import/export CSV natif conforme à la liste de suppression.',
      alternative: 'Import / Export CSV natif',
    },
  ];

  res.json({
    agencyName: DEFAULT_AGENCY_NAME,
    models: MODELS,
    integrations,
  });
});

// Dashboard KPIs
apiRouter.get('/dashboard', async (_req, res) => {
  const allProspects = db.select().from(prospects).all().map(mapProspectRow);
  const pendingApprovals = db
    .select()
    .from(approvals)
    .where(eq(approvals.status, 'pending'))
    .all();
  const allKeywords = db.select().from(keywords).all();
  const allCities = db.select().from(cities).all();
  const metricRows = db.select().from(gscMetrics).all();

  const trackerSummary = await runSeoTracker(
    metricRows.map((m) => ({
      id: m.id,
      city: m.city,
      keyword: m.keyword,
      date: m.date,
      impressions: m.impressions,
      clicks: m.clicks,
      ctr: m.ctr,
      position: m.position,
      conversions: m.conversions,
      source: m.source as 'gsc_api' | 'csv' | 'mock',
    }))
  );

  const activeProspects = allProspects.filter((p) => !p.do_not_contact && p.status !== 'ne plus contacter');
  const toContact = activeProspects.filter((p) =>
    ['nouveau', 'validé', 'message préparé'].includes(p.status)
  );
  const highPriority = activeProspects.filter((p) => p.commercial_score >= 65);
  const campaignsInPrep = activeProspects.filter((p) => p.status === 'message préparé');

  res.json({
    kpis: {
      totalProspects: allProspects.length,
      toContactCount: toContact.length,
      highPriorityCount: highPriority.length,
      campaignsInPrepCount: campaignsInPrep.length,
      trackedKeywordsCount: allKeywords.length,
      trackedCitiesCount: allCities.length,
      pendingApprovalsCount: pendingApprovals.length,
    },
    seoSummary: trackerSummary,
    metrics: metricRows,
    mapProspects: activeProspects.filter((p) => p.lat !== null && p.lng !== null),
  });
});

// Real Google Places API (New) proxy search
apiRouter.post('/places/search', async (req, res) => {
  const parsed = PlacesSearchInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Paramètres de recherche invalides', details: parsed.error.flatten() });
    return;
  }

  const result = await searchGooglePlacesText(parsed.data);
  if (result.errorCode === 'QUOTA_EXCEEDED') {
    res.status(429).json({
      error: result.errorMessage,
      errorCode: 'RESOURCE_EXHAUSTED',
      places: [],
    });
    return;
  }
  if (result.mode === 'error') {
    res.status(502).json({
      error: result.errorMessage || 'Erreur Places API',
      errorCode: result.errorCode,
      places: [],
    });
    return;
  }

  const suppressionRows = db.select().from(suppressionList).all();
  const enriched = result.places.map((p) => ({
    ...p,
    suppressed: isCandidateSuppressed(
      {
        company_name: p.companyName,
        website: p.website,
        professional_phone: p.phone,
        professional_email: null,
      },
      suppressionRows
    ),
  }));

  res.json({
    mode: result.mode,
    places: enriched,
  });
});

// Import a verified Google Place lead directly into prospects & score deterministically
apiRouter.post('/places/import', async (req, res) => {
  const body = req.body as {
    googlePlaceId: string;
    companyName: string;
    sector: string;
    city: string;
    formattedAddress?: string;
    lat?: number | null;
    lng?: number | null;
    phone?: string | null;
    website?: string | null;
    rating?: number | null;
    userRatingCount?: number | null;
    googleMapsUri: string;
  };

  if (!body.companyName || !body.googleMapsUri) {
    res.status(400).json({ error: 'Nom d’entreprise et lien Google Maps requis.' });
    return;
  }

  const suppressionRows = db.select().from(suppressionList).all();
  if (
    isCandidateSuppressed(
      {
        company_name: body.companyName,
        website: body.website ?? null,
        professional_phone: body.phone ?? null,
        professional_email: null,
      },
      suppressionRows
    )
  ) {
    res.status(403).json({
      error: 'Cette entreprise figure dans la liste de suppression (Loi 09-08 — Ne plus contacter).',
    });
    return;
  }

  const existing = db.select().from(prospects).all().map((p) => ({
    company_name: p.companyName,
    city: p.city,
    website: p.website,
    professional_phone: p.professionalPhone,
  }));

  if (
    findDuplicateMatch(
      {
        company_name: body.companyName,
        city: body.city || 'Casablanca',
        website: body.website ?? null,
        professional_phone: body.phone ?? null,
      },
      existing
    )
  ) {
    res.status(409).json({ error: 'Doublon détecté : ce prospect existe déjà dans votre base.' });
    return;
  }

  const now = new Date().toISOString();
  const prospectId = crypto.randomUUID();
  const normalizedPhone = normalizeMoroccanPhone(body.phone);
  const sectorRow = db.select().from(sectors).where(eq(sectors.name, body.sector)).get();
  const auditOut = await auditPublicWebsite(body.website ?? null);
  const websiteQuality = !body.website
    ? 'inconnue'
    : auditOut.hasHttps === false || auditOut.isMobileFriendly === false
    ? 'faible'
    : auditOut.issues.length >= 2
    ? 'moyenne'
    : 'bonne';

  const scored = computeCommercialScore({
    hasWebsite: Boolean(body.website),
    website: body.website ?? null,
    websiteQuality,
    isOutdatedSite: websiteQuality === 'faible',
    isMobileFriendly: auditOut.isMobileFriendly,
    hasContactForm: auditOut.hasContactForm,
    hasWhatsappLink: auditOut.hasWhatsappLink,
    poorLocalVisibility: !body.website || (body.userRatingCount ?? 0) < 20,
    gbpRating: body.rating ?? null,
    gbpReviewCount: body.userRatingCount ?? null,
    hasGooglePlaceId: Boolean(body.googlePlaceId),
    isHighInterestSector: sectorRow?.highInterest ?? false,
    sectorName: body.sector || 'Service local',
    confirmedActivity: true,
    professionalPhone: normalizedPhone,
    professionalEmail: null,
    publicSourceUrl: body.googleMapsUri,
  });

  const drafts = await runOutreachDrafter({
    company_name: body.companyName,
    city: body.city || 'Casablanca',
    sector: body.sector || 'Service local',
    recommended_service: scored.recommendedService,
    detected_needs: scored.detectedNeeds,
    language: 'fr',
    agency_name: DEFAULT_AGENCY_NAME,
  });

  db.insert(prospects)
    .values({
      id: prospectId,
      companyName: body.companyName,
      sector: body.sector || 'Service local',
      city: body.city || 'Casablanca',
      country: 'Maroc',
      address: body.formattedAddress || null,
      lat: body.lat ?? null,
      lng: body.lng ?? null,
      googlePlaceId: body.googlePlaceId || null,
      rating: body.rating ?? null,
      userRatingCount: body.userRatingCount ?? null,
      website: body.website ?? null,
      professionalPhone: normalizedPhone,
      professionalEmail: null,
      publicSourceUrl: body.googleMapsUri,
      collectionDate: now,
      hasWebsite: Boolean(body.website),
      websiteQuality,
      commercialScore: scored.totalScore,
      scoreBreakdownJson: JSON.stringify(scored.breakdown),
      confidenceScore: 86,
      confidenceLevel: 'élevé',
      detectedNeedsJson: JSON.stringify(scored.detectedNeeds),
      recommendedService: scored.recommendedService,
      personalizedMessage: drafts.email,
      status: 'nouveau',
      requiresHumanVerification: false,
      doNotContact: false,
      isDemo: false,
      uncertaintiesJson: JSON.stringify([
        ...auditOut.uncertainties,
        'Email public non fourni par Google Places API (champ laissé à null).',
      ]),
      createdAt: now,
      updatedAt: now,
    })
    .run();

  db.insert(prospectHistory)
    .values({
      id: crypto.randomUUID(),
      prospectId,
      action: 'Import Google Maps (Places API New)',
      previousStatus: null,
      newStatus: 'nouveau',
      note: `Source officielle : ${body.googleMapsUri}`,
      actor: 'utilisateur',
      createdAt: now,
    })
    .run();

  db.insert(audits)
    .values({
      id: crypto.randomUUID(),
      prospectId,
      url: body.website ?? null,
      sourceMode: auditOut.sourceMode,
      performanceMobile: auditOut.performanceMobile,
      performanceDesktop: auditOut.performanceDesktop,
      seoScore: auditOut.seoScore,
      hasHttps: auditOut.hasHttps,
      isMobileFriendly: auditOut.isMobileFriendly,
      hasContactForm: auditOut.hasContactForm,
      hasWhatsappLink: auditOut.hasWhatsappLink,
      titleTag: auditOut.titleTag,
      metaDescription: auditOut.metaDescription,
      issuesJson: JSON.stringify(auditOut.issues),
      recommendationsJson: JSON.stringify(auditOut.recommendations),
      uncertaintiesJson: JSON.stringify(auditOut.uncertainties),
      analyzedAt: now,
    })
    .run();

  db.insert(messages)
    .values([
      {
        id: crypto.randomUUID(),
        prospectId,
        channel: 'email',
        subject: `Visibilité digitale à ${body.city || 'Maroc'} — ${body.companyName}`,
        body: drafts.email,
        status: 'brouillon',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        prospectId,
        channel: 'whatsapp',
        subject: null,
        body: drafts.whatsapp,
        status: 'brouillon',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: crypto.randomUUID(),
        prospectId,
        channel: 'linkedin',
        subject: null,
        body: drafts.linkedin,
        status: 'brouillon',
        createdAt: now,
        updatedAt: now,
      },
    ])
    .run();

  db.insert(approvals)
    .values({
      id: crypto.randomUUID(),
      prospectId,
      actionType: 'campagne_prospection',
      title: `Valider brouillons Google Maps — ${body.companyName}`,
      summary: `Prospect réel importé via Places API (${scored.totalScore}/100).`,
      payloadJson: JSON.stringify({ prospectId }),
      status: 'pending',
      reviewerNote: null,
      createdAt: now,
      decidedAt: null,
    })
    .run();

  const created = db.select().from(prospects).where(eq(prospects.id, prospectId)).get()!;
  res.status(201).json({ prospect: mapProspectRow(created) });
});

// Multi-agent orchestration jobs
apiRouter.post('/jobs', async (req, res) => {
  const parsed = SearchJobInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Paramètres de recherche invalides', details: parsed.error.flatten() });
    return;
  }

  if (isServerlessEnvironment()) {
    const jobId = await runSearchOrchestrationNow(parsed.data);
    const job = db.select().from(jobs).where(eq(jobs.id, jobId)).get();
    const logs = db
      .select()
      .from(jobLogs)
      .where(eq(jobLogs.jobId, jobId))
      .orderBy(desc(jobLogs.createdAt))
      .all();

    res.status(200).json({
      jobId,
      job: job
        ? {
            id: job.id,
            type: job.type,
            status: job.status,
            progressPercent: job.progressPercent,
            input: safeJsonParse(job.inputJson, {}),
            steps: safeJsonParse(job.stepsJson, []),
            decisions: safeJsonParse(job.decisionsJson, []),
            uncertainties: safeJsonParse(job.uncertaintiesJson, []),
            tokenUsage: safeJsonParse(job.tokenUsageJson, { promptTokens: 0, outputTokens: 0, mode: 'mock' }),
            resultSummary: job.resultSummary,
            createdAt: job.createdAt,
            updatedAt: job.updatedAt,
          }
        : null,
      logs,
    });
    return;
  }

  const jobId = enqueueSearchOrchestration(parsed.data);
  res.status(202).json({ jobId });
});

apiRouter.get('/jobs', (_req, res) => {
  const rows = db.select().from(jobs).orderBy(desc(jobs.createdAt)).limit(20).all();
  res.json({
    jobs: rows.map((j) => ({
      id: j.id,
      type: j.type,
      status: j.status,
      progressPercent: j.progressPercent,
      input: safeJsonParse(j.inputJson, {}),
      steps: safeJsonParse(j.stepsJson, []),
      decisions: safeJsonParse(j.decisionsJson, []),
      uncertainties: safeJsonParse(j.uncertaintiesJson, []),
      tokenUsage: safeJsonParse(j.tokenUsageJson, { promptTokens: 0, outputTokens: 0, mode: 'mock' }),
      resultSummary: j.resultSummary,
      createdAt: j.createdAt,
      updatedAt: j.updatedAt,
    })),
  });
});

apiRouter.get('/jobs/:id', (req, res) => {
  const job = db.select().from(jobs).where(eq(jobs.id, req.params.id)).get();
  if (!job) {
    res.status(404).json({ error: 'Job introuvable' });
    return;
  }
  const logs = db
    .select()
    .from(jobLogs)
    .where(eq(jobLogs.jobId, job.id))
    .orderBy(desc(jobLogs.createdAt))
    .all();

  res.json({
    job: {
      id: job.id,
      type: job.type,
      status: job.status,
      progressPercent: job.progressPercent,
      input: safeJsonParse(job.inputJson, {}),
      steps: safeJsonParse(job.stepsJson, []),
      decisions: safeJsonParse(job.decisionsJson, []),
      uncertainties: safeJsonParse(job.uncertaintiesJson, []),
      tokenUsage: safeJsonParse(job.tokenUsageJson, { promptTokens: 0, outputTokens: 0, mode: 'mock' }),
      resultSummary: job.resultSummary,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    },
    logs,
  });
});

// Prospects CRUD + re-analyze + export + import CSV
apiRouter.get('/prospects', (_req, res) => {
  const rows = db.select().from(prospects).orderBy(desc(prospects.commercialScore)).all();
  res.json({ prospects: rows.map(mapProspectRow) });
});

apiRouter.get('/prospects/export.csv', (req, res) => {
  const idsParam = typeof req.query.ids === 'string' ? req.query.ids.split(',').filter(Boolean) : null;
  const allRows = db.select().from(prospects).orderBy(desc(prospects.commercialScore)).all();
  const filteredRows = idsParam ? allRows.filter((r) => idsParam.includes(r.id)) : allRows;
  const mapped = filteredRows.map(mapProspectRow);
  const suppressionRows = db.select().from(suppressionList).all();

  const { csv, exportedCount, excludedCount } = exportProspectsToCsv(mapped, suppressionRows);

  // Record export in approvals audit log
  const now = new Date().toISOString();
  db.insert(approvals)
    .values({
      id: crypto.randomUUID(),
      prospectId: null,
      actionType: 'export_prospects',
      title: `Export CSV (${exportedCount} prospect(s))`,
      summary: `${exportedCount} exporté(s), ${excludedCount} exclu(s) par liste de suppression Loi 09-08.`,
      payloadJson: JSON.stringify({ exportedCount, excludedCount }),
      status: 'approved',
      reviewerNote: 'Export déclenché manuellement',
      createdAt: now,
      decidedAt: now,
    })
    .run();

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="prospects-maroc-seo.csv"');
  res.send(csv);
});

apiRouter.post('/prospects/import-csv', (req, res) => {
  const { csvText } = req.body as { csvText?: string };
  if (!csvText || typeof csvText !== 'string') {
    res.status(400).json({ error: 'Contenu CSV requis.' });
    return;
  }

  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    res.status(400).json({ error: 'Le CSV doit contenir une ligne d’en-tête et au moins une ligne de données.' });
    return;
  }

  const suppressionRows = db.select().from(suppressionList).all();
  const existing = db.select().from(prospects).all().map((p) => ({
    company_name: p.companyName,
    city: p.city,
    website: p.website,
    professional_phone: p.professionalPhone,
  }));

  let imported = 0;
  let skipped = 0;
  const now = new Date().toISOString();

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const companyName = cols[0];
    const sector = cols[1] || 'Autre secteur';
    const city = cols[2] || 'Casablanca';
    const website = cols[3] || null;
    const phone = normalizeMoroccanPhone(cols[4]);
    const email = cols[5] || null;
    const sourceUrl = cols[6] || `https://import-csv.local/${i}`;

    if (!companyName) {
      skipped += 1;
      continue;
    }

    if (
      isCandidateSuppressed(
        { company_name: companyName, website, professional_phone: phone, professional_email: email },
        suppressionRows
      ) ||
      findDuplicateMatch({ company_name: companyName, city, website, professional_phone: phone }, existing)
    ) {
      skipped += 1;
      continue;
    }

    const scored = computeCommercialScore({
      hasWebsite: Boolean(website),
      website,
      websiteQuality: website ? 'inconnue' : 'inconnue',
      isOutdatedSite: null,
      isMobileFriendly: null,
      hasContactForm: null,
      hasWhatsappLink: null,
      poorLocalVisibility: true,
      gbpRating: null,
      gbpReviewCount: null,
      hasGooglePlaceId: false,
      isHighInterestSector: false,
      sectorName: sector,
      confirmedActivity: true,
      professionalPhone: phone,
      professionalEmail: email,
      publicSourceUrl: sourceUrl,
    });

    const id = crypto.randomUUID();
    db.insert(prospects)
      .values({
        id,
        companyName,
        sector,
        city,
        country: 'Maroc',
        address: null,
        lat: null,
        lng: null,
        googlePlaceId: null,
        rating: null,
        userRatingCount: null,
        website,
        professionalPhone: phone,
        professionalEmail: email,
        publicSourceUrl: sourceUrl,
        collectionDate: now,
        hasWebsite: Boolean(website),
        websiteQuality: 'inconnue',
        commercialScore: scored.totalScore,
        scoreBreakdownJson: JSON.stringify(scored.breakdown),
        confidenceScore: 70,
        confidenceLevel: 'moyen',
        detectedNeedsJson: JSON.stringify(scored.detectedNeeds),
        recommendedService: scored.recommendedService,
        personalizedMessage: `Bonjour ${companyName}, nous proposons un accompagnement digital local à ${city}. (Conformité Loi 09-08 : répondez STOP pour ne plus être contacté).`,
        status: 'nouveau',
        requiresHumanVerification: true,
        doNotContact: false,
        isDemo: false,
        uncertaintiesJson: JSON.stringify(['Import manuel CSV : audit technique et vérification à lancer.']),
        createdAt: now,
        updatedAt: now,
      })
      .run();

    existing.push({ company_name: companyName, city, website, professional_phone: phone });
    imported += 1;
  }

  res.json({ imported, skipped });
});

apiRouter.get('/prospects/:id', (req, res) => {
  const row = db.select().from(prospects).where(eq(prospects.id, req.params.id)).get();
  if (!row) {
    res.status(404).json({ error: 'Prospect introuvable' });
    return;
  }

  const auditRows = db
    .select()
    .from(audits)
    .where(eq(audits.prospectId, row.id))
    .orderBy(desc(audits.analyzedAt))
    .all();

  const messageRows = db
    .select()
    .from(messages)
    .where(eq(messages.prospectId, row.id))
    .all();

  const seoRows = db
    .select()
    .from(seoRecommendations)
    .where(eq(seoRecommendations.prospectId, row.id))
    .all();

  res.json({
    prospect: mapProspectRow(row),
    audits: auditRows.map((a) => ({
      id: a.id,
      prospectId: a.prospectId,
      url: a.url,
      sourceMode: a.sourceMode,
      performanceMobile: a.performanceMobile,
      performanceDesktop: a.performanceDesktop,
      seoScore: a.seoScore,
      hasHttps: a.hasHttps,
      isMobileFriendly: a.isMobileFriendly,
      hasContactForm: a.hasContactForm,
      hasWhatsappLink: a.hasWhatsappLink,
      titleTag: a.titleTag,
      metaDescription: a.metaDescription,
      issues: safeJsonParse(a.issuesJson, []),
      recommendations: safeJsonParse(a.recommendationsJson, []),
      uncertainties: safeJsonParse(a.uncertaintiesJson, []),
      analyzedAt: a.analyzedAt,
    })),
    messages: messageRows,
    seoRecommendations: seoRows.map((s) => ({
      id: s.id,
      keyword: s.keyword,
      city: s.city,
      language: s.language,
      search_intent: s.searchIntent,
      priority: s.priority,
      recommended_page: s.recommendedPage,
      secondary_keywords: safeJsonParse(s.secondaryKeywordsJson, []),
      content_outline: safeJsonParse(s.contentOutlineJson, []),
      technical_actions: safeJsonParse(s.technicalActionsJson, []),
      local_seo_actions: safeJsonParse(s.localSeoActionsJson, []),
      gbp_actions: safeJsonParse(s.gbpActionsJson, []),
      human_review_required: s.humanReviewRequired,
      uncertainties: safeJsonParse(s.uncertaintiesJson, []),
    })),
  });
});

apiRouter.patch('/prospects/:id', (req, res) => {
  const row = db.select().from(prospects).where(eq(prospects.id, req.params.id)).get();
  if (!row) {
    res.status(404).json({ error: 'Prospect introuvable' });
    return;
  }

  const parsed = ProspectPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données invalides', details: parsed.error.flatten() });
    return;
  }

  const data = parsed.data;
  const now = new Date().toISOString();
  const isDnc = data.do_not_contact === true || data.status === 'ne plus contacter';
  const nextStatus = isDnc ? 'ne plus contacter' : data.status || row.status;

  db.update(prospects)
    .set({
      status: nextStatus,
      website: data.website !== undefined ? data.website : row.website,
      hasWebsite: data.website !== undefined ? Boolean(data.website) : row.hasWebsite,
      professionalPhone:
        data.professional_phone !== undefined
          ? normalizeMoroccanPhone(data.professional_phone)
          : row.professionalPhone,
      professionalEmail:
        data.professional_email !== undefined ? data.professional_email : row.professionalEmail,
      personalizedMessage:
        data.personalized_message !== undefined ? data.personalized_message : row.personalizedMessage,
      requiresHumanVerification:
        data.requires_human_verification !== undefined
          ? data.requires_human_verification
          : row.requiresHumanVerification,
      doNotContact: isDnc ? true : row.doNotContact,
      updatedAt: now,
    })
    .where(eq(prospects.id, row.id))
    .run();

  db.insert(prospectHistory)
    .values({
      id: crypto.randomUUID(),
      prospectId: row.id,
      action: isDnc ? 'Opposition / Ne plus contacter (Loi 09-08)' : 'Mise à jour manuelle',
      previousStatus: row.status,
      newStatus: nextStatus,
      note: data.note || null,
      actor: 'utilisateur',
      createdAt: now,
    })
    .run();

  if (isDnc) {
    db.insert(suppressionList)
      .values({
        id: crypto.randomUUID(),
        companyName: row.companyName,
        normalizedName: normalizeCompanyName(row.companyName),
        normalizedDomain: normalizeDomain(row.website),
        normalizedPhone: normalizeMoroccanPhone(row.professionalPhone),
        normalizedEmail: row.professionalEmail?.trim().toLowerCase() || null,
        reason: data.note || 'Demande manuelle « Ne plus contacter » (Loi 09-08)',
        createdAt: now,
      })
      .run();
  }

  const updated = db.select().from(prospects).where(eq(prospects.id, row.id)).get()!;
  res.json({ prospect: mapProspectRow(updated) });
});

// Update individual channel message draft
apiRouter.patch('/messages/:id', (req, res) => {
  const { body, subject, status } = req.body as { body?: string; subject?: string; status?: string };
  const row = db.select().from(messages).where(eq(messages.id, req.params.id)).get();
  if (!row) {
    res.status(404).json({ error: 'Message introuvable' });
    return;
  }

  const now = new Date().toISOString();
  db.update(messages)
    .set({
      body: body ?? row.body,
      subject: subject !== undefined ? subject : row.subject,
      status: status ?? row.status,
      updatedAt: now,
    })
    .where(eq(messages.id, row.id))
    .run();

  const updated = db.select().from(messages).where(eq(messages.id, row.id)).get();
  res.json({ message: updated });
});

// Re-analyze a single prospect (audit + deterministic re-score)
apiRouter.post('/prospects/:id/reanalyze', async (req, res) => {
  const row = db.select().from(prospects).where(eq(prospects.id, req.params.id)).get();
  if (!row) {
    res.status(404).json({ error: 'Prospect introuvable' });
    return;
  }

  const now = new Date().toISOString();
  const auditOut = await auditPublicWebsite(row.website);
  const sectorRow = db.select().from(sectors).where(eq(sectors.name, row.sector)).get();

  const websiteQuality = !row.website
    ? 'inconnue'
    : auditOut.hasHttps === false || auditOut.isMobileFriendly === false
    ? 'faible'
    : auditOut.issues.length >= 2
    ? 'moyenne'
    : 'bonne';

  const scored = computeCommercialScore({
    hasWebsite: Boolean(row.website),
    website: row.website,
    websiteQuality,
    isOutdatedSite: websiteQuality === 'faible',
    isMobileFriendly: auditOut.isMobileFriendly,
    hasContactForm: auditOut.hasContactForm,
    hasWhatsappLink: auditOut.hasWhatsappLink,
    poorLocalVisibility: !row.website || (row.userRatingCount ?? 0) < 20,
    gbpRating: row.rating,
    gbpReviewCount: row.userRatingCount,
    hasGooglePlaceId: Boolean(row.googlePlaceId),
    isHighInterestSector: sectorRow?.highInterest ?? false,
    sectorName: row.sector,
    confirmedActivity: true,
    professionalPhone: row.professionalPhone,
    professionalEmail: row.professionalEmail,
    publicSourceUrl: row.publicSourceUrl,
  });

  db.insert(audits)
    .values({
      id: crypto.randomUUID(),
      prospectId: row.id,
      url: row.website,
      sourceMode: auditOut.sourceMode,
      performanceMobile: auditOut.performanceMobile,
      performanceDesktop: auditOut.performanceDesktop,
      seoScore: auditOut.seoScore,
      hasHttps: auditOut.hasHttps,
      isMobileFriendly: auditOut.isMobileFriendly,
      hasContactForm: auditOut.hasContactForm,
      hasWhatsappLink: auditOut.hasWhatsappLink,
      titleTag: auditOut.titleTag,
      metaDescription: auditOut.metaDescription,
      issuesJson: JSON.stringify(auditOut.issues),
      recommendationsJson: JSON.stringify(auditOut.recommendations),
      uncertaintiesJson: JSON.stringify(auditOut.uncertainties),
      analyzedAt: now,
    })
    .run();

  db.update(prospects)
    .set({
      websiteQuality,
      commercialScore: scored.totalScore,
      scoreBreakdownJson: JSON.stringify(scored.breakdown),
      detectedNeedsJson: JSON.stringify(scored.detectedNeeds),
      recommendedService: scored.recommendedService,
      uncertaintiesJson: JSON.stringify(auditOut.uncertainties),
      updatedAt: now,
    })
    .where(eq(prospects.id, row.id))
    .run();

  db.insert(prospectHistory)
    .values({
      id: crypto.randomUUID(),
      prospectId: row.id,
      action: 'Ré-analyse technique & scoring déterministe',
      previousStatus: row.status,
      newStatus: row.status,
      note: `Nouveau score : ${scored.totalScore}/100 (${auditOut.sourceMode})`,
      actor: 'utilisateur',
      createdAt: now,
    })
    .run();

  const updated = db.select().from(prospects).where(eq(prospects.id, row.id)).get()!;
  res.json({ prospect: mapProspectRow(updated) });
});

// Local SEO Module
apiRouter.get('/seo', (_req, res) => {
  const recs = db.select().from(seoRecommendations).orderBy(desc(seoRecommendations.createdAt)).all();
  const drafts = db.select().from(contentDrafts).orderBy(desc(contentDrafts.createdAt)).all();
  const metrics = db.select().from(gscMetrics).all();

  res.json({
    recommendations: recs.map((r) => ({
      id: r.id,
      url: r.url,
      keyword: r.keyword,
      city: r.city,
      language: r.language,
      search_intent: r.searchIntent,
      priority: r.priority,
      recommended_page: r.recommendedPage,
      secondary_keywords: safeJsonParse(r.secondaryKeywordsJson, []),
      content_outline: safeJsonParse(r.contentOutlineJson, []),
      technical_actions: safeJsonParse(r.technicalActionsJson, []),
      local_seo_actions: safeJsonParse(r.localSeoActionsJson, []),
      gbp_actions: safeJsonParse(r.gbpActionsJson, []),
      human_review_required: r.humanReviewRequired,
      uncertainties: safeJsonParse(r.uncertaintiesJson, []),
      createdAt: r.createdAt,
    })),
    drafts: drafts.map((d) => ({
      ...d,
      uncertainties: safeJsonParse(d.uncertaintiesJson, []),
    })),
    metrics,
  });
});

apiRouter.post('/seo/analyze', async (req, res) => {
  const parsed = SeoAnalysisInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Paramètres SEO invalides', details: parsed.error.flatten() });
    return;
  }

  const input = parsed.data;
  const combinedCheck = `${input.keyword} ${input.objectives} ${input.competitors}`;
  if (containsBlackHatDirective(combinedCheck)) {
    res.status(400).json({
      error:
        'Requête bloquée par l’Agent 10 (QA & Conformité) : les techniques black-hat (faux avis, achat massif de liens, spam, PBN) sont strictement interdites.',
    });
    return;
  }

  const qa = await runQaCompliance({ seoTextToCheck: combinedCheck, suppressionEntries: [] });
  if (qa.verdict === 'rejeté') {
    res.status(400).json({ error: qa.violations.join(' ') });
    return;
  }

  const rec = await runLocalSeoAnalyst(input);
  const popularity = await runEthicalPopularity({ sector: 'Entreprise locale', city: input.city });
  const draft = await runContentWriter({
    title: `Page locale : ${input.keyword} (${input.city})`,
    city: input.city,
    keyword: input.keyword,
    language: input.language,
    channel: 'page_locale',
  });

  const now = new Date().toISOString();
  const recId = crypto.randomUUID();
  db.insert(seoRecommendations)
    .values({
      id: recId,
      prospectId: null,
      url: input.url || null,
      keyword: rec.keyword,
      city: rec.city,
      language: rec.language,
      searchIntent: rec.search_intent,
      priority: rec.priority,
      recommendedPage: rec.recommended_page,
      secondaryKeywordsJson: JSON.stringify(rec.secondary_keywords),
      contentOutlineJson: JSON.stringify(rec.content_outline),
      technicalActionsJson: JSON.stringify(rec.technical_actions),
      localSeoActionsJson: JSON.stringify(rec.local_seo_actions),
      gbpActionsJson: JSON.stringify(rec.gbp_actions),
      humanReviewRequired: true,
      uncertaintiesJson: JSON.stringify(rec.uncertainties),
      createdAt: now,
    })
    .run();

  const draftId = crypto.randomUUID();
  db.insert(contentDrafts)
    .values({
      id: draftId,
      prospectId: null,
      title: draft.title,
      channel: 'page_locale',
      language: input.language,
      body: draft.body,
      status: 'brouillon',
      uncertaintiesJson: JSON.stringify(draft.uncertainties),
      createdAt: now,
    })
    .run();

  // Gate: submit content draft to Validation Center
  db.insert(approvals)
    .values({
      id: crypto.randomUUID(),
      prospectId: null,
      actionType: 'publication_contenu',
      title: `Valider brouillon SEO : ${draft.title}`,
      summary: `Langue ${input.language.toUpperCase()} · Ville ${input.city} · Statut : brouillon`,
      payloadJson: JSON.stringify({ draftId, recId }),
      status: 'pending',
      reviewerNote: null,
      createdAt: now,
      decidedAt: null,
    })
    .run();

  res.status(201).json({
    recommendation: { ...rec, id: recId },
    draft: { ...draft, id: draftId, language: input.language },
    popularity,
  });
});

// Human Validation Center
apiRouter.get('/approvals', (_req, res) => {
  const rows = db.select().from(approvals).orderBy(desc(approvals.createdAt)).all();
  res.json({
    approvals: rows.map((a) => ({
      id: a.id,
      prospectId: a.prospectId,
      actionType: a.actionType,
      title: a.title,
      summary: a.summary,
      payload: safeJsonParse(a.payloadJson, {}),
      status: a.status,
      reviewerNote: a.reviewerNote,
      createdAt: a.createdAt,
      decidedAt: a.decidedAt,
    })),
  });
});

apiRouter.post('/approvals/:id/decide', (req, res) => {
  const row = db.select().from(approvals).where(eq(approvals.id, req.params.id)).get();
  if (!row) {
    res.status(404).json({ error: 'Demande de validation introuvable' });
    return;
  }

  const parsed = ApprovalDecisionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Décision invalide', details: parsed.error.flatten() });
    return;
  }

  const now = new Date().toISOString();
  const { decision, reviewerNote, modifiedPayload } = parsed.data;

  db.update(approvals)
    .set({
      status: decision,
      reviewerNote: reviewerNote || null,
      payloadJson: modifiedPayload ? JSON.stringify(modifiedPayload) : row.payloadJson,
      decidedAt: now,
    })
    .where(eq(approvals.id, row.id))
    .run();

  // Propagate human validation to prospect if linked
  if (row.prospectId) {
    const p = db.select().from(prospects).where(eq(prospects.id, row.prospectId)).get();
    if (p) {
      const nextStatus =
        decision === 'rejected'
          ? 'non intéressé'
          : row.actionType === 'validation_prospect'
          ? 'validé'
          : 'message préparé';

      db.update(prospects)
        .set({
          status: nextStatus,
          requiresHumanVerification: false,
          updatedAt: now,
        })
        .where(eq(prospects.id, p.id))
        .run();

      db.insert(prospectHistory)
        .values({
          id: crypto.randomUUID(),
          prospectId: p.id,
          action: `Centre de validation (${decision})`,
          previousStatus: p.status,
          newStatus: nextStatus,
          note: reviewerNote || row.title,
          actor: 'validateur-humain',
          createdAt: now,
        })
        .run();
    }
  }

  res.json({ ok: true, status: decision });
});

// Settings CRUD (cities, sectors, keywords, suppression list)
apiRouter.get('/settings', (_req, res) => {
  res.json({
    cities: db.select().from(cities).all(),
    sectors: db.select().from(sectors).all(),
    keywords: db.select().from(keywords).all(),
    suppressionList: db.select().from(suppressionList).orderBy(desc(suppressionList.createdAt)).all(),
  });
});

apiRouter.post('/settings/cities', (req, res) => {
  const { name, region, lat, lng } = req.body as {
    name?: string;
    region?: string;
    lat?: number;
    lng?: number;
  };
  if (!name?.trim()) {
    res.status(400).json({ error: 'Nom de ville requis' });
    return;
  }
  const id = crypto.randomUUID();
  db.insert(cities)
    .values({
      id,
      name: name.trim(),
      region: region?.trim() || 'Maroc',
      lat: typeof lat === 'number' ? lat : 33.5731,
      lng: typeof lng === 'number' ? lng : -7.5898,
    })
    .run();
  res.status(201).json({ id, name: name.trim() });
});

apiRouter.delete('/settings/cities/:id', (req, res) => {
  db.delete(cities).where(eq(cities.id, req.params.id)).run();
  res.json({ ok: true });
});

apiRouter.post('/settings/sectors', (req, res) => {
  const { name, highInterest } = req.body as { name?: string; highInterest?: boolean };
  if (!name?.trim()) {
    res.status(400).json({ error: 'Nom de secteur requis' });
    return;
  }
  const id = crypto.randomUUID();
  db.insert(sectors)
    .values({
      id,
      name: name.trim(),
      highInterest: Boolean(highInterest),
      placesQueryHint: name.trim(),
    })
    .run();
  res.status(201).json({ id, name: name.trim() });
});

apiRouter.patch('/settings/sectors/:id', (req, res) => {
  const { highInterest } = req.body as { highInterest?: boolean };
  db.update(sectors)
    .set({ highInterest: Boolean(highInterest) })
    .where(eq(sectors.id, req.params.id))
    .run();
  res.json({ ok: true });
});

apiRouter.delete('/settings/sectors/:id', (req, res) => {
  db.delete(sectors).where(eq(sectors.id, req.params.id)).run();
  res.json({ ok: true });
});

apiRouter.post('/settings/keywords', (req, res) => {
  const { keyword, city, language } = req.body as {
    keyword?: string;
    city?: string;
    language?: 'fr' | 'ar' | 'darija';
  };
  if (!keyword?.trim() || !city?.trim()) {
    res.status(400).json({ error: 'Mot-clé et ville requis' });
    return;
  }
  const id = crypto.randomUUID();
  db.insert(keywords)
    .values({
      id,
      keyword: keyword.trim(),
      city: city.trim(),
      language: language || 'fr',
      createdAt: new Date().toISOString(),
    })
    .run();
  res.status(201).json({ id });
});

apiRouter.delete('/settings/keywords/:id', (req, res) => {
  db.delete(keywords).where(eq(keywords.id, req.params.id)).run();
  res.json({ ok: true });
});
