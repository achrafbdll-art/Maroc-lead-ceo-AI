import { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Copy,
  Check,
  ExternalLink,
  Mail,
  MessageCircle,
  Ban,
  RefreshCw,
} from 'lucide-react';
import { PROSPECT_STATUSES } from '../../shared/schemas.ts';
import type { AuditReport, Prospect, ProspectStatus, SeoRecommendation } from '../../shared/types.ts';
import { ProspectsMap } from '../components/ProspectsMap.tsx';

interface ChannelMessage {
  id: string;
  prospectId: string;
  channel: 'email' | 'whatsapp' | 'linkedin';
  subject: string | null;
  body: string;
  status: string;
}

export function ProspectDetailPage({
  prospectId,
  onBack,
  onUpdated,
}: {
  prospectId: string;
  onBack: () => void;
  onUpdated: () => void;
}) {
  const [prospect, setProspect] = useState<Prospect | null>(null);
  const [audits, setAudits] = useState<AuditReport[]>([]);
  const [messages, setMessages] = useState<ChannelMessage[]>([]);
  const [seoRecs, setSeoRecs] = useState<SeoRecommendation[]>([]);
  const [activeChannel, setActiveChannel] = useState<'email' | 'whatsapp' | 'linkedin'>('email');
  const [editedBody, setEditedBody] = useState('');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusNote, setStatusNote] = useState('');

  const loadDetail = useCallback(async () => {
    const res = await fetch(`/api/prospects/${prospectId}`);
    if (!res.ok) return;
    const json = (await res.json()) as {
      prospect: Prospect;
      audits: AuditReport[];
      messages: ChannelMessage[];
      seoRecommendations: SeoRecommendation[];
    };
    setProspect(json.prospect);
    setAudits(json.audits);
    setMessages(json.messages);
    setSeoRecs(json.seoRecommendations);
    const current = json.messages.find((m) => m.channel === activeChannel);
    setEditedBody(current?.body ?? json.prospect.personalized_message);
  }, [prospectId, activeChannel]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    const current = messages.find((m) => m.channel === activeChannel);
    if (current) setEditedBody(current.body);
  }, [activeChannel, messages]);

  const handleSaveMessage = async () => {
    const target = messages.find((m) => m.channel === activeChannel);
    if (!target) return;
    setSaving(true);
    try {
      await fetch(`/api/messages/${target.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: editedBody }),
      });
      await loadDetail();
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (newStatus: ProspectStatus) => {
    if (!prospect) return;
    await fetch(`/api/prospects/${prospect.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: newStatus,
        note: statusNote || `Passage au statut ${newStatus}`,
      }),
    });
    setStatusNote('');
    await loadDetail();
    onUpdated();
  };

  const handleDoNotContact = async () => {
    if (!prospect) return;
    await fetch(`/api/prospects/${prospect.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        do_not_contact: true,
        status: 'ne plus contacter',
        note: 'Ajouté à la liste de suppression Loi 09-08 depuis la fiche prospect',
      }),
    });
    await loadDetail();
    onUpdated();
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(editedBody);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (!prospect) {
    return <div className="p-8 text-sm text-slate-500">Chargement de la fiche prospect...</div>;
  }

  const latestAudit = audits[0] || null;
  const cleanWaPhone = (prospect.professional_phone || '').replace(/[^\d]/g, '');
  const mailtoHref = prospect.professional_email
    ? `mailto:${encodeURIComponent(prospect.professional_email)}?subject=${encodeURIComponent(
        `Visibilité locale à ${prospect.city} — ${prospect.company_name}`
      )}&body=${encodeURIComponent(editedBody)}`
    : null;
  const waHref = cleanWaPhone
    ? `https://wa.me/${cleanWaPhone}?text=${encodeURIComponent(editedBody)}`
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Retour au tableau
          </button>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{prospect.company_name}</h1>
          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
            <span>{prospect.sector}</span>
            <span>·</span>
            <span>{prospect.city}, Maroc</span>
            <span>·</span>
            <span>Collecté le {prospect.collection_date.slice(0, 10)}</span>
            {prospect.is_demo && (
              <>
                <span>·</span>
                <span className="font-mono text-amber-700 font-semibold">DÉMO</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={prospect.status}
            disabled={prospect.do_not_contact}
            onChange={(e) => void handleStatusChange(e.target.value as ProspectStatus)}
            className="text-xs border border-slate-200 rounded-md px-3 py-2 bg-white font-medium"
          >
            {PROSPECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                Statut : {s}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void fetch(`/api/prospects/${prospect.id}/reanalyze`, { method: 'POST' }).then(() => loadDetail())}
            className="px-3 py-2 text-xs font-medium border border-slate-200 bg-white rounded-md hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Ré-analyser
          </button>

          {!prospect.do_not_contact && (
            <button
              type="button"
              onClick={() => void handleDoNotContact()}
              className="px-3 py-2 text-xs font-medium bg-red-600 text-white rounded-md hover:bg-red-700 inline-flex items-center gap-1.5"
            >
              <Ban className="w-3.5 h-3.5" /> Ne plus contacter
            </button>
          )}
        </div>
      </div>

      {prospect.do_not_contact && (
        <div className="p-3.5 rounded-md border border-red-200 bg-red-50 text-xs text-red-900 font-medium">
          Prospect inscrit sur la liste de suppression (Loi 09-08). Exclu de toute future recherche, campagne ou export CSV.
        </div>
      )}

      {/* Top Info + Google Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Coordonnées & Traçabilité publique</h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-slate-500">Téléphone professionnel</dt>
              <dd className="font-mono text-slate-900 mt-0.5">{prospect.professional_phone || 'null'}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Email professionnel public</dt>
              <dd className="font-mono text-slate-900 mt-0.5 break-all">{prospect.professional_email || 'null'}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Site web</dt>
              <dd className="mt-0.5">
                {prospect.website ? (
                  <a href={prospect.website} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline break-all">
                    {prospect.website}
                  </a>
                ) : (
                  <span className="text-red-700 font-medium">Absent (null)</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Confiance des données</dt>
              <dd className="font-medium text-slate-900 mt-0.5">
                {prospect.confidence_level} ({prospect.confidence_score}/100)
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-slate-500">Adresse</dt>
              <dd className="text-slate-800 mt-0.5">{prospect.address || 'Non renseignée (null)'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-slate-500">Source publique (obligatoire)</dt>
              <dd className="mt-0.5">
                <a
                  href={prospect.public_source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-700 hover:underline break-all"
                >
                  {prospect.public_source_url} <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </dd>
            </div>
          </dl>

          {prospect.uncertainties.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-1">
              <div className="text-xs font-semibold text-amber-800">Incertitudes signalées</div>
              <ul className="text-xs text-slate-600 list-disc pl-4 space-y-0.5">
                {prospect.uncertainties.map((u, idx) => (
                  <li key={idx}>{u}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Localisation Google Maps</h2>
          {prospect.lat !== null && prospect.lng !== null ? (
            <ProspectsMap
              markers={[
                {
                  id: prospect.id,
                  title: prospect.company_name,
                  city: prospect.city,
                  sector: prospect.sector,
                  address: prospect.address,
                  lat: prospect.lat,
                  lng: prospect.lng,
                  score: prospect.commercial_score,
                  hasWebsite: prospect.has_website,
                  phone: prospect.professional_phone,
                  rating: prospect.rating,
                  reviewCount: prospect.user_rating_count,
                  sourceUrl: prospect.public_source_url,
                  isDemo: prospect.is_demo,
                },
              ]}
              center={{ lat: prospect.lat, lng: prospect.lng }}
              zoom={14}
              heightClass="h-[260px]"
            />
          ) : (
            <div className="h-[260px] flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-md">
              Coordonnées GPS non disponibles pour ce prospect.
            </div>
          )}
        </div>
      </div>

      {/* Deterministic Score Breakdown + Site Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Score commercial déterministe</h2>
              <p className="text-xs text-slate-500">Service conseillé : {prospect.recommended_service}</p>
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-blue-700">
              {prospect.commercial_score}/100
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {prospect.score_breakdown.map((item) => (
              <div key={item.key} className="py-2.5 flex items-start justify-between gap-4 text-xs">
                <div>
                  <div className="font-medium text-slate-900">
                    {item.label}
                    {item.uncertain && <span className="text-amber-700 ml-1.5">(incertain)</span>}
                  </div>
                  <div className="text-slate-500 mt-0.5">{item.evidence}</div>
                </div>
                <div className="font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                  {item.points} / {item.maxPoints}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Audit technique & SEO</h2>
            {latestAudit && (
              <span className="text-xs font-mono text-slate-500">{latestAudit.sourceMode}</span>
            )}
          </div>

          {latestAudit ? (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-2 text-center border border-slate-100 rounded-md p-3 bg-slate-50">
                <div>
                  <div className="text-slate-500">Mobile</div>
                  <div className="font-mono font-semibold text-sm text-slate-900 mt-0.5">
                    {latestAudit.performanceMobile ?? 'N/A'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Desktop</div>
                  <div className="font-mono font-semibold text-sm text-slate-900 mt-0.5">
                    {latestAudit.performanceDesktop ?? 'N/A'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">HTTPS</div>
                  <div className="font-mono font-semibold text-sm text-slate-900 mt-0.5">
                    {latestAudit.hasHttps === null ? 'N/A' : latestAudit.hasHttps ? 'Oui' : 'Non'}
                  </div>
                </div>
              </div>

              <div>
                <div className="font-semibold text-slate-800 mb-1">Problèmes détectés</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-600">
                  {latestAudit.issues.map((issue, idx) => (
                    <li key={idx}>{issue}</li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="font-semibold text-slate-800 mb-1">Recommandations</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-600">
                  {latestAudit.recommendations.map((rec, idx) => (
                    <li key={idx}>{rec}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">Aucun audit enregistré.</p>
          )}

          {seoRecs.length > 0 && (
            <div className="pt-3 border-t border-slate-100 text-xs">
              <div className="font-semibold text-slate-800">Mot-clé SEO local lié</div>
              <div className="text-slate-600 mt-0.5">{seoRecs[0].keyword} → {seoRecs[0].recommended_page}</div>
            </div>
          )}
        </div>
      </div>

      {/* 3-Channel Manual Outreach Composer */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Préparation des messages (envoi manuel uniquement)
            </h2>
            <p className="text-xs text-slate-500">
              Aucun envoi automatique. Mention d’opposition Loi 09-08 incluse dans chaque message.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(['email', 'whatsapp', 'linkedin'] as const).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setActiveChannel(ch)}
                className={`px-3 py-1 text-xs rounded capitalize transition-colors ${
                  activeChannel === ch ? 'bg-white text-slate-900 font-medium shadow-sm' : 'text-slate-600'
                }`}
              >
                {ch}
              </button>
            ))}
          </div>
        </div>

        <textarea
          rows={7}
          value={editedBody}
          disabled={prospect.do_not_contact}
          onChange={(e) => setEditedBody(e.target.value)}
          className="w-full text-sm border border-slate-200 rounded-md p-3 font-sans"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving || prospect.do_not_contact}
              onClick={() => void handleSaveMessage()}
              className="px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? 'Enregistrement...' : 'Enregistrer le brouillon'}
            </button>

            <button
              type="button"
              disabled={prospect.do_not_contact}
              onClick={() => void handleCopy()}
              className="px-3 py-2 text-xs font-medium border border-slate-200 rounded-md hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copié' : 'Copier le message'}
            </button>

            {mailtoHref && !prospect.do_not_contact && (
              <a
                href={mailtoHref}
                onClick={() => void handleStatusChange('contacté manuellement')}
                className="px-3 py-2 text-xs font-medium border border-slate-200 rounded-md hover:bg-slate-50 inline-flex items-center gap-1.5 text-slate-800"
              >
                <Mail className="w-3.5 h-3.5" /> Ouvrir mailto:
              </a>
            )}

            {waHref && !prospect.do_not_contact && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => void handleStatusChange('contacté manuellement')}
                className="px-3 py-2 text-xs font-medium border border-emerald-200 bg-emerald-50 text-emerald-800 rounded-md hover:bg-emerald-100 inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" /> Ouvrir WhatsApp (wa.me)
              </a>
            )}
          </div>
        </div>
      </div>

      {/* History */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
        <h2 className="text-base font-semibold text-slate-900">Historique & Journalisation</h2>
        <div className="divide-y divide-slate-100 text-xs">
          {prospect.history.map((h) => (
            <div key={h.id} className="py-2.5 flex items-start justify-between gap-4">
              <div>
                <div className="font-medium text-slate-900">{h.action}</div>
                {h.note && <div className="text-slate-600 mt-0.5">{h.note}</div>}
                <div className="text-slate-400 mt-0.5">
                  Acteur : {h.actor} {h.newStatus ? `· Statut → ${h.newStatus}` : ''}
                </div>
              </div>
              <div className="font-mono text-slate-500 whitespace-nowrap">{h.createdAt.slice(0, 16).replace('T', ' ')}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
