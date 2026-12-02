import type { z } from 'zod';
import type {
  ApprovalActionTypeSchema,
  ApprovalItemSchema,
  ApprovalStatusSchema,
  AuditReportSchema,
  ConfidenceLevelSchema,
  LanguageSchema,
  OutreachMessagesSchema,
  ProspectHistoryEntrySchema,
  ProspectSchema,
  ProspectStatusSchema,
  QaVerdictSchema,
  ScoreBreakdownItemSchema,
  SearchJobInputSchema,
  SeoAnalysisInputSchema,
  SeoRecommendationSchema,
  WebsiteQualitySchema,
} from './schemas.ts';

export type ProspectStatus = z.infer<typeof ProspectStatusSchema>;
export type WebsiteQuality = z.infer<typeof WebsiteQualitySchema>;
export type ConfidenceLevel = z.infer<typeof ConfidenceLevelSchema>;
export type SupportedLanguage = z.infer<typeof LanguageSchema>;
export type ScoreBreakdownItem = z.infer<typeof ScoreBreakdownItemSchema>;
export type ProspectHistoryEntry = z.infer<typeof ProspectHistoryEntrySchema>;
export type Prospect = z.infer<typeof ProspectSchema>;
export type AuditReport = z.infer<typeof AuditReportSchema>;
export type SeoRecommendation = z.infer<typeof SeoRecommendationSchema>;
export type OutreachMessages = z.infer<typeof OutreachMessagesSchema>;
export type ApprovalActionType = z.infer<typeof ApprovalActionTypeSchema>;
export type ApprovalStatus = z.infer<typeof ApprovalStatusSchema>;
export type ApprovalItem = z.infer<typeof ApprovalItemSchema>;
export type SearchJobInput = z.infer<typeof SearchJobInputSchema>;
export type SeoAnalysisInput = z.infer<typeof SeoAnalysisInputSchema>;
export type QaVerdict = z.infer<typeof QaVerdictSchema>;

export interface IntegrationStatus {
  id: string;
  name: string;
  role: string;
  status: 'OK' | 'MOCK' | 'NON CONFIGURÉ';
  details: string;
  alternative: string;
}

export interface AgentStepState {
  agentNumber: number;
  agentName: string;
  phase: 'Plan' | 'Fan-out' | 'Merge' | 'Review' | 'Gate';
  status: 'pending' | 'running' | 'done' | 'failed';
  summary?: string;
}

export interface JobRecord {
  id: string;
  type: string;
  status: 'pending' | 'running' | 'needs_review' | 'done' | 'failed';
  progressPercent: number;
  input: Record<string, unknown>;
  steps: AgentStepState[];
  decisions: string[];
  uncertainties: string[];
  tokenUsage: {
    promptTokens: number;
    outputTokens: number;
    mode: 'gemini' | 'mock';
  };
  resultSummary: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface JobLogEntry {
  id: string;
  jobId: string;
  level: 'info' | 'warn' | 'error';
  agentName: string;
  message: string;
  durationMs: number | null;
  createdAt: string;
}

export interface GscMetricEntry {
  id: string;
  city: string;
  keyword: string;
  date: string;
  impressions: number;
  clicks: number;
  ctr: number;
  position: number;
  conversions: number;
  source: 'gsc_api' | 'csv' | 'mock';
}
