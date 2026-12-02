import { CheckCircle2, Clock, Loader2, AlertCircle } from 'lucide-react';
import type { JobLogEntry, JobRecord } from '../../shared/types.ts';

export function AgentPipelineLive({
  job,
  logs,
}: {
  job: JobRecord | null;
  logs: JobLogEntry[];
}) {
  if (!job) return null;

  return (
    <div className="border border-slate-200 bg-white rounded-lg p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Exécution multi-agents en direct
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Job {job.id.slice(0, 8)} · Mode : {job.tokenUsage.mode.toUpperCase()} · Statut : {job.status}
          </p>
        </div>
        <div className="text-right">
          <div className="text-lg font-mono font-semibold text-slate-900 tabular-nums">
            {job.progressPercent}%
          </div>
          <div className="w-40 h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1">
            <div
              className="h-full bg-blue-600 transition-all duration-300"
              style={{ width: `${job.progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {job.steps.map((step) => (
          <div
            key={`${step.agentNumber}-${step.phase}`}
            className="flex items-start gap-3 p-3 rounded-md border border-slate-200 bg-slate-50/50"
          >
            <div className="mt-0.5 shrink-0">
              {step.status === 'done' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
              {step.status === 'running' && <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />}
              {step.status === 'pending' && <Clock className="w-4 h-4 text-slate-400" />}
              {step.status === 'failed' && <AlertCircle className="w-4 h-4 text-red-600" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-900 truncate">{step.agentName}</span>
                <span className="text-[11px] font-mono text-slate-500 shrink-0">{step.phase}</span>
              </div>
              {step.summary && (
                <p className="text-xs text-slate-600 mt-0.5">{step.summary}</p>
              )}
            </div>
          </div>
        ))}
      </div>

      {job.resultSummary && (
        <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 text-sm text-slate-800">
          <span className="font-medium">Synthèse : </span>
          {job.resultSummary}
        </div>
      )}

      {job.uncertainties.length > 0 && (
        <div className="space-y-1">
          <div className="text-xs font-semibold text-amber-800">Incertitudes & limites signalées</div>
          <ul className="text-xs text-slate-600 space-y-1 list-disc pl-4">
            {job.uncertainties.map((u, i) => (
              <li key={i}>{u}</li>
            ))}
          </ul>
        </div>
      )}

      {logs.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-700">Logs structurés des agents</div>
          <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-md bg-slate-950 text-slate-100 p-3 font-mono text-xs space-y-1">
            {logs.map((l) => (
              <div key={l.id} className="flex gap-2">
                <span className="text-slate-400 shrink-0">{l.createdAt.slice(11, 19)}</span>
                <span className="text-blue-400 shrink-0">[{l.agentName}]</span>
                <span className={l.level === 'warn' ? 'text-amber-300' : l.level === 'error' ? 'text-red-400' : 'text-slate-100'}>
                  {l.message}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
