import { useState, useEffect } from 'react';
import { Check, X, Edit3 } from 'lucide-react';
import type { ApprovalItem } from '../../shared/types.ts';

export function ApprovalCenterPage({
  onDecided,
  onOpenProspect,
}: {
  onDecided: () => void;
  onOpenProspect: (id: string) => void;
}) {
  const [items, setItems] = useState<ApprovalItem[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const loadApprovals = async () => {
    const res = await fetch('/api/approvals');
    if (!res.ok) return;
    const json = (await res.json()) as { approvals: ApprovalItem[] };
    setItems(json.approvals);
  };

  useEffect(() => {
    void loadApprovals();
  }, []);

  const handleDecision = async (id: string, decision: 'approved' | 'modified' | 'rejected') => {
    await fetch(`/api/approvals/${id}/decide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        decision,
        reviewerNote: notes[id] || undefined,
      }),
    });
    await loadApprovals();
    onDecided();
  };

  const pending = items.filter((i) => i.status === 'pending');
  const history = items.filter((i) => i.status !== 'pending');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Centre de validation humaine</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Aucune publication, exportation ou campagne ne s’exécute sans votre validation explicite.
        </p>
      </div>

      {/* Pending Queue */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Actions en attente ({pending.length})
        </h2>

        {pending.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-500">
            Aucune action en attente de validation.
          </div>
        ) : (
          <div className="space-y-3">
            {pending.map((item) => (
              <div key={item.id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 font-mono">
                      {item.actionType} · {item.createdAt.slice(0, 16).replace('T', ' ')}
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 mt-0.5">{item.title}</h3>
                    <p className="text-sm text-slate-600 mt-1">{item.summary}</p>
                  </div>
                  {item.prospectId && (
                    <button
                      type="button"
                      onClick={() => onOpenProspect(item.prospectId!)}
                      className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
                    >
                      Voir fiche prospect
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                  <input
                    type="text"
                    value={notes[item.id] || ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    placeholder="Commentaire de validation (optionnel)..."
                    className="flex-1 min-w-[220px] text-xs border border-slate-200 rounded-md px-3 py-2"
                  />
                  <button
                    type="button"
                    onClick={() => void handleDecision(item.id, 'approved')}
                    className="px-3.5 py-2 text-xs font-medium bg-emerald-600 text-white rounded-md hover:bg-emerald-700 inline-flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" /> Approuver
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDecision(item.id, 'modified')}
                    className="px-3.5 py-2 text-xs font-medium border border-slate-200 bg-white text-slate-800 rounded-md hover:bg-slate-50 inline-flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Modifier & Valider
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDecision(item.id, 'rejected')}
                    className="px-3.5 py-2 text-xs font-medium bg-red-600 text-white rounded-md hover:bg-red-700 inline-flex items-center gap-1.5"
                  >
                    <X className="w-3.5 h-3.5" /> Refuser
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Audit Log */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
        <h2 className="text-base font-semibold text-slate-900">Journal d’audit des décisions</h2>
        <div className="divide-y divide-slate-100 text-xs">
          {history.map((h) => (
            <div key={h.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-medium text-slate-900">{h.title}</div>
                <div className="text-slate-500 mt-0.5">
                  {h.actionType} · Décision :{' '}
                  <span
                    className={
                      h.status === 'rejected'
                        ? 'text-red-700 font-medium'
                        : 'text-emerald-700 font-medium'
                    }
                  >
                    {h.status}
                  </span>
                  {h.reviewerNote ? ` · Note : ${h.reviewerNote}` : ''}
                </div>
              </div>
              <div className="font-mono text-slate-500">{(h.decidedAt || h.createdAt).slice(0, 16).replace('T', ' ')}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
