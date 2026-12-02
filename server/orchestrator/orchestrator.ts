import crypto from 'node:crypto';
import PQueue from 'p-queue';
import { DEFAULT_AGENCY_NAME } from '../../config/defaults.ts';
import { db } from '../../db/index.ts';
import {
  approvals,
  audits,
  jobs,
  messages,
  prospectHistory,
  prospects,
  sectors,
  suppressionList,
} from '../../db/schema.ts';
import type { AgentStepState, SearchJobInput } from '../../shared/types.ts';
import { runProspectResearcher } from '../agents/01-prospect-researcher.ts';
import { runCompanyVerifier } from '../agents/02-company-verifier.ts';
import { runSiteAuditor } from '../agents/03-site-auditor.ts';
import { runSalesQualifier } from '../agents/04-sales-qualifier.ts';
import { runOutreachDrafter } from '../agents/07-outreach-drafter.ts';
import { runQaCompliance } from '../agents/10-qa-compliance.ts';
import { findDuplicateMatch, isCandidateSuppressed } from '../services/deduplication.ts';
import { isGeminiConfigured } from '../services/gemini.ts';
import { logJobEvent } from '../services/logger.ts';
import { eq } from 'drizzle-orm';

const jobQueue = new PQueue({ concurrency: 2 });

function updateJobRecord(
  jobId: string,
  patch: Partial<{
    status: string;
    progressPercent: number;
    steps: AgentStepState[];
    decisions: string[];
    uncertainties: string[];
    tokenUsage: { promptTokens: number; outputTokens: number; mode: 'gemini' | 'mock' };
    resultSummary: string | null;
  }>
): void {
  const now = new Date().toISOString();
  const values: Record<string, unknown> = { updatedAt: now };
  if (patch.status !== undefined) values.status = patch.status;
  if (patch.progressPercent !== undefined) values.progressPercent = patch.progressPercent;
  if (patch.steps !== undefined) values.stepsJson = JSON.stringify(patch.steps);
  if (patch.decisions !== undefined) values.decisionsJson = JSON.stringify(patch.decisions);
  if (patch.uncertainties !== undefined) values.uncertaintiesJson = JSON.stringify(patch.uncertainties);
  if (patch.tokenUsage !== undefined) values.tokenUsageJson = JSON.stringify(patch.tokenUsage);
  if (patch.resultSummary !== undefined) values.resultSummary = patch.resultSummary;

  db.update(jobs).set(values).where(eq(jobs.id, jobId)).run();
}

function createSearchJobRecord(input: SearchJobInput): {
  jobId: string;
  initialSteps: AgentStepState[];
} {
  const jobId = crypto.randomUUID();
  const now = new Date().toISOString();

  const initialSteps: AgentStepState[] = [
    { agentNumber: 0, agentName: 'Orchestrateur (Plan DAG)', phase: 'Plan', status: 'pending' },
    { agentNumber: 1, agentName: 'Agent 1 · Chercheur de prospects', phase: 'Fan-out', status: 'pending' },
    { agentNumber: 2, agentName: 'Agent 2 · Vérificateur d’entreprise', phase: 'Fan-out', status: 'pending' },
    { agentNumber: 3, agentName: 'Agent 3 · Auditeur de site', phase: 'Fan-out', status: 'pending' },
    { agentNumber: 4, agentName: 'Agent 4 · Qualificateur commercial', phase: 'Merge', status: 'pending' },
    { agentNumber: 7, agentName: 'Agent 7 · Agent de prospection', phase: 'Merge', status: 'pending' },
    { agentNumber: 10, agentName: 'Agent 10 · QA & Conformité', phase: 'Review', status: 'pending' },
    { agentNumber: 99, agentName: 'Centre de validation humaine', phase: 'Gate', status: 'pending' },
  ];

  db.insert(jobs)
    .values({
      id: jobId,
      type: 'prospect_search',
      status: 'pending',
      progressPercent: 5,
      inputJson: JSON.stringify(input),
      stepsJson: JSON.stringify(initialSteps),
      decisionsJson: JSON.stringify([]),
      uncertaintiesJson: JSON.stringify([]),
      tokenUsageJson: JSON.stringify({
        promptTokens: 0,
        outputTokens: 0,
        mode: isGeminiConfigured() ? 'gemini' : 'mock',
      }),
      resultSummary: null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  return { jobId, initialSteps };
}

export function isServerlessEnvironment(): boolean {
  return Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY);
}

export function enqueueSearchOrchestration(input: SearchJobInput): string {
  const { jobId, initialSteps } = createSearchJobRecord(input);
  void jobQueue.add(() => executeSearchJob(jobId, input, initialSteps));
  return jobId;
}

export async function runSearchOrchestrationNow(input: SearchJobInput): Promise<string> {
  const { jobId, initialSteps } = createSearchJobRecord(input);
  await executeSearchJob(jobId, input, initialSteps);
  return jobId;
}

async function executeSearchJob(
  jobId: string,
  input: SearchJobInput,
  steps: AgentStepState[]
): Promise<void> {
  const decisions: string[] = [];
  const uncertainties: string[] = [];
  const fanOutQueue = new PQueue({ concurrency: 3 });

  const setStep = (agentNumber: number, status: AgentStepState['status'], summary?: string) => {
    const target = steps.find((s) => s.agentNumber === agentNumber);
    if (target) {
      target.status = status;
      if (summary) target.summary = summary;
    }
  };

  try {
    // 1. PLAN
    setStep(0, 'running', 'Construction du graphe de tâches (DAG)');
    updateJobRecord(jobId, { status: 'running', progressPercent: 12, steps });
    logJobEvent(jobId, 'Orchestrateur', `Planification DAG pour ${input.sector} à ${input.city} (max ${input.maxResults})`);

    const sectorRow = db.select().from(sectors).where(eq(sectors.name, input.sector)).get();
    const isHighInterestSector = sectorRow?.highInterest ?? false;
    decisions.push(
      `Secteur "${input.sector}" : ${isHighInterestSector ? 'fort intérêt (+8 pts)' : 'intérêt standard (+3 pts)'}`
    );
    setStep(0, 'done', 'DAG prêt (Plan → Fan-out → Merge → Review → Gate)');
    updateJobRecord(jobId, { progressPercent: 20, steps, decisions });

    // 2. AGENT 1 — RESEARCH
    setStep(1, 'running', 'Collecte de fiches publiques');
    updateJobRecord(jobId, { progressPercent: 28, steps });
    const t1 = Date.now();
    const research = await runProspectResearcher({
      city: input.city,
      sector: input.sector,
      keywords: input.keywords,
      maxResults: input.maxResults,
      placesQueryHint: sectorRow?.placesQueryHint,
    });
    uncertainties.push(...research.uncertainties);
    setStep(1, 'done', `${research.candidates.length} prospect(s) réel(s) collecté(s) (${research.mode})`);
    logJobEvent(jobId, 'Agent 1', `${research.candidates.length} prospects réels via ${research.mode}`, 'info', Date.now() - t1);
    updateJobRecord(jobId, { progressPercent: 42, steps, uncertainties });

    if (research.candidates.length === 0) {
      setStep(2, 'done', 'Aucun candidat à vérifier');
      setStep(3, 'done', 'Aucun audit requis');
      setStep(4, 'done', 'Aucun scoring requis');
      setStep(7, 'done', 'Aucun brouillon généré');
      setStep(10, 'done', 'Contrôle conformité terminé');
      setStep(99, 'done', 'Aucune validation requise');
      const emptySummary =
        'Aucun prospect réel trouvé via Google Places API ou Search Grounding pour ces critères (aucun lead fictif généré).';
      logJobEvent(jobId, 'Orchestrateur', emptySummary, 'warn');
      updateJobRecord(jobId, {
        status: 'done',
        progressPercent: 100,
        steps,
        decisions,
        uncertainties,
        resultSummary: emptySummary,
      });
      return;
    }

    // Load suppression list + existing prospects for deduplication
    const suppressionRows = db.select().from(suppressionList).all();
    const existingRows = db.select().from(prospects).all();
    const existingMapped = existingRows.map((p) => ({
      company_name: p.companyName,
      city: p.city,
      website: p.website,
      professional_phone: p.professionalPhone,
      professional_email: p.professionalEmail,
      confidence_score: p.confidenceScore,
    }));

    const batchAccepted: typeof existingMapped = [];
    let skippedSuppressed = 0;
    let skippedDuplicates = 0;
    let savedCount = 0;
    let pendingGateCount = 0;

    setStep(2, 'running', 'Vérification cohérence & +212');
    setStep(3, 'running', 'Audit technique respectueux robots.txt');
    updateJobRecord(jobId, { progressPercent: 52, steps });

    const processedProspects = await Promise.all(
      research.candidates.map((candidate) =>
        fanOutQueue.add(async () => {
          if (isCandidateSuppressed(candidate, suppressionRows)) {
            skippedSuppressed += 1;
            logJobEvent(jobId, 'Conformité', `Exclu (liste de suppression) : ${candidate.company_name}`, 'warn');
            return null;
          }

          if (findDuplicateMatch(candidate, [...existingMapped, ...batchAccepted])) {
            skippedDuplicates += 1;
            logJobEvent(jobId, 'Merge', `Doublon écarté : ${candidate.company_name}`);
            return null;
          }

          batchAccepted.push({
            company_name: candidate.company_name,
            city: candidate.city,
            website: candidate.website,
            professional_phone: candidate.professional_phone,
            professional_email: candidate.professional_email,
            confidence_score: 70,
          });

          const prospectId = crypto.randomUUID();
          const verifierOut = await runCompanyVerifier({
            company_name: candidate.company_name,
            city: candidate.city,
            website: candidate.website,
            professional_phone: candidate.professional_phone,
            professional_email: candidate.professional_email,
            public_source_url: candidate.public_source_url,
            rating: candidate.rating,
            user_rating_count: candidate.user_rating_count,
          });

          const auditOut = await runSiteAuditor({
            prospectId,
            website: candidate.website,
          });

          const qualifierOut = await runSalesQualifier({
            company_name: candidate.company_name,
            sector: candidate.sector,
            city: candidate.city,
            hasWebsite: Boolean(candidate.website),
            website: candidate.website,
            websiteQuality: auditOut.websiteQuality,
            isMobileFriendly: auditOut.isMobileFriendly,
            hasContactForm: auditOut.hasContactForm,
            hasWhatsappLink: auditOut.hasWhatsappLink,
            gbpRating: candidate.rating,
            gbpReviewCount: candidate.user_rating_count,
            hasGooglePlaceId: Boolean(candidate.google_place_id),
            isHighInterestSector,
            professionalPhone: verifierOut.normalized_phone || candidate.professional_phone,
            professionalEmail: candidate.professional_email,
            publicSourceUrl: candidate.public_source_url,
          });

          if (qualifierOut.commercial_score < input.minScore) {
            decisions.push(
              `${candidate.company_name} écarté (score ${qualifierOut.commercial_score} < seuil ${input.minScore})`
            );
            return null;
          }

          const outreachOut = await runOutreachDrafter({
            company_name: candidate.company_name,
            city: candidate.city,
            sector: candidate.sector,
            recommended_service: qualifierOut.recommended_service,
            detected_needs: qualifierOut.detected_needs,
            language: input.language,
            agency_name: DEFAULT_AGENCY_NAME,
          });

          // Review loop with Agent 10 (max 2 retries)
          let currentEmail = outreachOut.email;
          let qaVerdict = await runQaCompliance({
            prospect: {
              company_name: candidate.company_name,
              website: candidate.website,
              professional_phone: verifierOut.normalized_phone || candidate.professional_phone,
              professional_email: candidate.professional_email,
              public_source_url: candidate.public_source_url,
              collection_date: candidate.collection_date,
              personalized_message: currentEmail,
            },
            suppressionEntries: suppressionRows,
          });

          let retryLoop = 0;
          while (qaVerdict.verdict === 'à corriger' && retryLoop < 2) {
            retryLoop += 1;
            logJobEvent(jobId, 'Agent 10', `Relance ciblée #${retryLoop} pour ${candidate.company_name}`, 'warn');
            currentEmail = `${currentEmail}\n\nConformité Loi 09-08 : répondez STOP pour ne plus être contacté.`;
            qaVerdict = await runQaCompliance({
              prospect: {
                company_name: candidate.company_name,
                website: candidate.website,
                professional_phone: verifierOut.normalized_phone || candidate.professional_phone,
                professional_email: candidate.professional_email,
                public_source_url: candidate.public_source_url,
                collection_date: candidate.collection_date,
                personalized_message: currentEmail,
              },
              suppressionEntries: suppressionRows,
            });
          }

          if (qaVerdict.verdict === 'rejeté') {
            logJobEvent(
              jobId,
              'Agent 10',
              `Rejeté par QA (${candidate.company_name}) : ${qaVerdict.violations.join('; ')}`,
              'warn'
            );
            return null;
          }

          const allUncertainties = [
            ...verifierOut.uncertainties,
            ...auditOut.uncertainties,
            ...qualifierOut.uncertainties,
            ...outreachOut.uncertainties,
            ...qaVerdict.uncertainties,
          ];

          const now = new Date().toISOString();
          const initialStatus = verifierOut.requires_human_verification ? 'à vérifier' : 'nouveau';
          const isDemo = false;

          db.insert(prospects)
            .values({
              id: prospectId,
              companyName: candidate.company_name,
              sector: candidate.sector,
              city: candidate.city,
              country: 'Maroc',
              address: candidate.address,
              lat: candidate.lat,
              lng: candidate.lng,
              googlePlaceId: candidate.google_place_id,
              rating: candidate.rating,
              userRatingCount: candidate.user_rating_count,
              website: candidate.website,
              professionalPhone: verifierOut.normalized_phone || candidate.professional_phone,
              professionalEmail: candidate.professional_email,
              publicSourceUrl: candidate.public_source_url,
              collectionDate: candidate.collection_date,
              hasWebsite: Boolean(candidate.website),
              websiteQuality: auditOut.websiteQuality,
              commercialScore: qualifierOut.commercial_score,
              scoreBreakdownJson: JSON.stringify(qualifierOut.score_breakdown),
              confidenceScore: verifierOut.confidence_score,
              confidenceLevel: verifierOut.confidence_level,
              detectedNeedsJson: JSON.stringify(qualifierOut.detected_needs),
              recommendedService: qualifierOut.recommended_service,
              personalizedMessage: currentEmail,
              status: initialStatus,
              requiresHumanVerification: verifierOut.requires_human_verification,
              doNotContact: false,
              isDemo,
              uncertaintiesJson: JSON.stringify(allUncertainties),
              createdAt: now,
              updatedAt: now,
            })
            .run();

          db.insert(prospectHistory)
            .values({
              id: crypto.randomUUID(),
              prospectId,
              action: `Collecte multi-agents (${candidate.source_kind})`,
              previousStatus: null,
              newStatus: initialStatus,
              note: qualifierOut.explanation,
              actor: 'orchestrator',
              createdAt: now,
            })
            .run();

          db.insert(audits)
            .values({
              id: crypto.randomUUID(),
              prospectId,
              url: candidate.website,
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
                subject: `Opportunité digitale locale — ${candidate.company_name}`,
                body: currentEmail,
                status: 'brouillon',
                createdAt: now,
                updatedAt: now,
              },
              {
                id: crypto.randomUUID(),
                prospectId,
                channel: 'whatsapp',
                subject: null,
                body: outreachOut.whatsapp,
                status: 'brouillon',
                createdAt: now,
                updatedAt: now,
              },
              {
                id: crypto.randomUUID(),
                prospectId,
                channel: 'linkedin',
                subject: null,
                body: outreachOut.linkedin,
                status: 'brouillon',
                createdAt: now,
                updatedAt: now,
              },
            ])
            .run();

          // GATE: create human approval entry
          db.insert(approvals)
            .values({
              id: crypto.randomUUID(),
              prospectId,
              actionType: verifierOut.requires_human_verification
                ? 'validation_prospect'
                : 'campagne_prospection',
              title: `Valider prospect & brouillons — ${candidate.company_name}`,
              summary: `Score ${qualifierOut.commercial_score}/100 · Confiance ${verifierOut.confidence_level} (${verifierOut.confidence_score}%) · Source : ${candidate.source_kind}`,
              payloadJson: JSON.stringify({
                prospectId,
                city: candidate.city,
                score: qualifierOut.commercial_score,
                recommendedService: qualifierOut.recommended_service,
              }),
              status: 'pending',
              reviewerNote: null,
              createdAt: now,
              decidedAt: null,
            })
            .run();

          savedCount += 1;
          pendingGateCount += 1;
          return prospectId;
        })
      )
    );

    const validSaved = processedProspects.filter(Boolean).length;
    setStep(2, 'done', `${validSaved} fiche(s) vérifiée(s)`);
    setStep(3, 'done', 'Audits techniques & robots.txt terminés');
    setStep(4, 'done', 'Scoring déterministe /100 appliqué');
    setStep(7, 'done', 'Brouillons 3 canaux générés (aucun envoi auto)');
    setStep(10, 'done', `Contrôle QA/Loi 09-08 terminé (${skippedSuppressed} exclu(s), ${skippedDuplicates} doublon(s))`);
    setStep(99, 'done', `${pendingGateCount} action(s) mise(s) en attente dans le Centre de validation`);

    decisions.push(
      `Fusion & Dédoublonnage : ${savedCount} prospect(s) enregistré(s), ${skippedDuplicates} doublon(s) ignoré(s), ${skippedSuppressed} exclu(s) par suppression_list.`
    );

    const finalSummary = `${savedCount} prospect(s) qualifié(s) via ${research.mode}. ${pendingGateCount} demande(s) envoyée(s) au Centre de validation humaine.`;
    logJobEvent(jobId, 'Orchestrateur', finalSummary);

    updateJobRecord(jobId, {
      status: pendingGateCount > 0 ? 'needs_review' : 'done',
      progressPercent: 100,
      steps,
      decisions,
      uncertainties,
      resultSummary: finalSummary,
    });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Erreur inconnue de l’orchestrateur';
    logJobEvent(jobId, 'Orchestrateur', errMsg, 'error');
    updateJobRecord(jobId, {
      status: 'failed',
      progressPercent: 100,
      steps,
      decisions,
      uncertainties: [...uncertainties, errMsg],
      resultSummary: errMsg,
    });
  }
}
