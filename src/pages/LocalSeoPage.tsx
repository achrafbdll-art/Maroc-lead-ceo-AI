import { useState, useEffect } from 'react';
import { Globe, Loader2, ShieldAlert } from 'lucide-react';
import type { GscMetricEntry, SeoRecommendation, SupportedLanguage } from '../../shared/types.ts';

interface ContentDraftRow {
  id: string;
  title: string;
  channel: string;
  language: string;
  body: string;
  status: string;
  uncertainties: string[];
  createdAt: string;
}

export function LocalSeoPage({
  cities,
  onSubmitted,
}: {
  cities: Array<{ name: string }>;
  onSubmitted: () => void;
}) {
  const [url, setUrl] = useState('');
  const [keyword, setKeyword] = useState('création site web Casablanca');
  const [city, setCity] = useState(cities[0]?.name || 'Casablanca');
  const [language, setLanguage] = useState<SupportedLanguage>('fr');
  const [competitors, setCompetitors] = useState('');
  const [objectives, setObjectives] = useState('Générer des appels et demandes de devis locaux');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<SeoRecommendation[]>([]);
  const [drafts, setDrafts] = useState<ContentDraftRow[]>([]);
  const [metrics, setMetrics] = useState<GscMetricEntry[]>([]);

  const loadSeo = async () => {
    const res = await fetch('/api/seo');
    if (!res.ok) return;
    const json = (await res.json()) as {
      recommendations: SeoRecommendation[];
      drafts: ContentDraftRow[];
      metrics: GscMetricEntry[];
    };
    setRecommendations(json.recommendations);
    setDrafts(json.drafts);
    setMetrics(json.metrics);
  };

  useEffect(() => {
    void loadSeo();
  }, []);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/seo/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, keyword, city, language, competitors, objectives }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error || 'Analyse SEO refusée.');
      } else {
        await loadSeo();
        onSubmitted();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Module SEO local</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Audit technique, pages locales FR / Arabe / Darija, plan éditorial et optimisation Google Business Profile 100 % conforme.
        </p>
      </div>

      <form onSubmit={handleAnalyze} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">URL du site (optionnel)</label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://entreprise.ma"
              className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Mot-clé cible</label>
            <input
              type="text"
              required
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Ville</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
              >
                {cities.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Langue</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
              >
                <option value="fr">Français</option>
                <option value="ar">Arabe</option>
                <option value="darija">Darija</option>
              </select>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Concurrents locaux</label>
            <input
              type="text"
              value={competitors}
              onChange={(e) => setCompetitors(e.target.value)}
              placeholder="domaines concurrents..."
              className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
            />
          </div>
          <div className="flex gap-3 items-end">
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-700 mb-1">Objectifs</label>
              <input
                type="text"
                value={objectives}
                onChange={(e) => setObjectives(e.target.value)}
                className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
              Analyser SEO local
            </button>
          </div>
        </div>
      </form>

      {errorMsg && (
        <div className="p-4 rounded-md border border-red-200 bg-red-50 text-xs text-red-900 flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
          <div>{errorMsg}</div>
        </div>
      )}

      {/* Recommendations */}
      <div className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          Plans SEO locaux générés ({recommendations.length})
        </h2>
        {recommendations.map((rec, idx) => (
          <div key={rec.id || idx} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {rec.keyword} · {rec.city}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Langue : {rec.language.toUpperCase()} · Intention : {rec.search_intent} · Page cible :{' '}
                  <span className="font-mono text-blue-700">{rec.recommended_page}</span>
                </p>
              </div>
              <span className="text-xs font-medium text-slate-700">
                Priorité {rec.priority} · Revue humaine requise
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <div className="font-semibold text-slate-800 mb-1.5">Mots-clés secondaires</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-600">
                  {rec.secondary_keywords.map((k, i) => (
                    <li key={i}>{k}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-slate-800 mb-1.5">Plan éditorial</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-600">
                  {rec.content_outline.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-slate-800 mb-1.5">Actions techniques</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-600">
                  {rec.technical_actions.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-slate-800 mb-1.5">Google Business Profile & Local</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-600">
                  {[...rec.local_seo_actions, ...rec.gbp_actions].map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </div>
            </div>

            {rec.uncertainties.length > 0 && (
              <div className="text-[11px] text-amber-800 border-t border-slate-100 pt-2">
                Limites : {rec.uncertainties.join(' ')}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Content Drafts */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Brouillons de contenu (statut : brouillon)
        </h2>
        <div className="divide-y divide-slate-100">
          {drafts.map((d) => (
            <div key={d.id} className="py-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900">{d.title}</span>
                <span className="font-mono text-amber-700">
                  {d.language.toUpperCase()} · {d.status}
                </span>
              </div>
              <pre className="text-xs text-slate-600 whitespace-pre-wrap font-sans bg-slate-50 p-3 rounded border border-slate-100">
                {d.body}
              </pre>
            </div>
          ))}
        </div>
      </div>

      {/* GSC / GA4 Tracking table */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Suivi Search Console & GA4 par ville</h2>
          <span className="text-xs font-mono text-slate-500">Source : MOCK (OAuth non configuré)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-medium">Mois</th>
                <th className="py-2 pr-3 font-medium">Ville</th>
                <th className="py-2 pr-3 font-medium">Mot-clé</th>
                <th className="py-2 pr-3 font-medium text-right">Impressions</th>
                <th className="py-2 pr-3 font-medium text-right">Clics</th>
                <th className="py-2 pr-3 font-medium text-right">CTR</th>
                <th className="py-2 pr-3 font-medium text-right">Position</th>
                <th className="py-2 font-medium text-right">Conversions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metrics.slice(-12).map((m) => (
                <tr key={m.id}>
                  <td className="py-2 pr-3 font-mono text-slate-600">{m.date.slice(0, 7)}</td>
                  <td className="py-2 pr-3 text-slate-800">{m.city}</td>
                  <td className="py-2 pr-3 text-slate-700">{m.keyword}</td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums">{m.impressions}</td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums text-blue-700 font-medium">{m.clicks}</td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums">{m.ctr}%</td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums">{m.position}</td>
                  <td className="py-2 text-right font-mono tabular-nums font-medium">{m.conversions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
