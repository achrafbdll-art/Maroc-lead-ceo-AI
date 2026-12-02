import { useState, useEffect } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { IntegrationStatus, SupportedLanguage } from '../../shared/types.ts';

interface SettingsPayload {
  cities: Array<{ id: string; name: string; region: string; lat: number; lng: number }>;
  sectors: Array<{ id: string; name: string; highInterest: boolean }>;
  keywords: Array<{ id: string; keyword: string; city: string; language: string }>;
  suppressionList: Array<{
    id: string;
    companyName: string | null;
    normalizedDomain: string | null;
    normalizedPhone: string | null;
    reason: string;
    createdAt: string;
  }>;
}

export function SettingsPage({
  integrations,
  models,
  agencyName,
  onSettingsChanged,
}: {
  integrations: IntegrationStatus[];
  models: { ORCHESTRATOR_MODEL: string; WORKER_MODEL: string; CHEAP_MODEL: string };
  agencyName: string;
  onSettingsChanged: () => void;
}) {
  const [settings, setSettings] = useState<SettingsPayload | null>(null);
  const [newCity, setNewCity] = useState('');
  const [newRegion, setNewRegion] = useState('Maroc');
  const [newSector, setNewSector] = useState('');
  const [newSectorHigh, setNewSectorHigh] = useState(true);
  const [newKeyword, setNewKeyword] = useState('');
  const [newKeywordCity, setNewKeywordCity] = useState('Casablanca');
  const [newKeywordLang, setNewKeywordLang] = useState<SupportedLanguage>('fr');

  const loadSettings = async () => {
    const res = await fetch('/api/settings');
    if (!res.ok) return;
    const json = (await res.json()) as SettingsPayload;
    setSettings(json);
  };

  useEffect(() => {
    void loadSettings();
  }, []);

  const addCity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCity.trim()) return;
    await fetch('/api/settings/cities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newCity, region: newRegion }),
    });
    setNewCity('');
    await loadSettings();
    onSettingsChanged();
  };

  const addSector = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSector.trim()) return;
    await fetch('/api/settings/sectors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newSector, highInterest: newSectorHigh }),
    });
    setNewSector('');
    await loadSettings();
    onSettingsChanged();
  };

  const addKeyword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyword.trim()) return;
    await fetch('/api/settings/keywords', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keyword: newKeyword, city: newKeywordCity, language: newKeywordLang }),
    });
    setNewKeyword('');
    await loadSettings();
    onSettingsChanged();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Paramètres & Intégrations</h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Agence configurée : <span className="font-semibold text-slate-900">{agencyName}</span> · Gestion des référentiels, modèles Gemini et liste de suppression Loi 09-08.
        </p>
      </div>

      {/* Integrations Status */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">État des intégrations</h2>
        <div className="divide-y divide-slate-100">
          {integrations.map((int) => (
            <div key={int.id} className="py-3 flex flex-wrap items-start justify-between gap-4 text-xs">
              <div>
                <div className="font-semibold text-slate-900">{int.name}</div>
                <div className="text-slate-600 mt-0.5">{int.role}</div>
                <div className="text-slate-500 mt-0.5">{int.details} · Alternative : {int.alternative}</div>
              </div>
              <div
                className={`font-mono font-semibold whitespace-nowrap ${
                  int.status === 'OK'
                    ? 'text-emerald-700'
                    : int.status === 'MOCK'
                    ? 'text-amber-700'
                    : 'text-slate-500'
                }`}
              >
                {int.status}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Models Config */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
        <h2 className="text-base font-semibold text-slate-900">Modèles Gemini configurables (config/models.ts)</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-3 rounded border border-slate-200 bg-slate-50">
            <div className="text-slate-500">ORCHESTRATOR_MODEL</div>
            <div className="font-mono font-semibold text-slate-900 mt-1">{models.ORCHESTRATOR_MODEL}</div>
          </div>
          <div className="p-3 rounded border border-slate-200 bg-slate-50">
            <div className="text-slate-500">WORKER_MODEL</div>
            <div className="font-mono font-semibold text-slate-900 mt-1">{models.WORKER_MODEL}</div>
          </div>
          <div className="p-3 rounded border border-slate-200 bg-slate-50">
            <div className="text-slate-500">CHEAP_MODEL</div>
            <div className="font-mono font-semibold text-slate-900 mt-1">{models.CHEAP_MODEL}</div>
          </div>
        </div>
      </div>

      {/* Cities, Sectors, Keywords */}
      {settings && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Cities */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Villes ({settings.cities.length})</h2>
            <form onSubmit={addCity} className="flex gap-2">
              <input
                type="text"
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                placeholder="Ajouter une ville..."
                className="flex-1 text-xs border border-slate-200 rounded px-2.5 py-1.5"
              />
              <input
                type="text"
                value={newRegion}
                onChange={(e) => setNewRegion(e.target.value)}
                placeholder="Région"
                className="w-24 text-xs border border-slate-200 rounded px-2 py-1.5"
              />
              <button type="submit" className="px-2.5 py-1.5 bg-slate-900 text-white rounded text-xs">
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>
            <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto text-xs">
              {settings.cities.map((c) => (
                <div key={c.id} className="py-2 flex items-center justify-between">
                  <span>{c.name} <span className="text-slate-400">· {c.region}</span></span>
                  <button
                    type="button"
                    onClick={() => void fetch(`/api/settings/cities/${c.id}`, { method: 'DELETE' }).then(loadSettings)}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Sectors */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Secteurs ({settings.sectors.length})</h2>
            <form onSubmit={addSector} className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSector}
                  onChange={(e) => setNewSector(e.target.value)}
                  placeholder="Nouveau secteur..."
                  className="flex-1 text-xs border border-slate-200 rounded px-2.5 py-1.5"
                />
                <button type="submit" className="px-2.5 py-1.5 bg-slate-900 text-white rounded text-xs">
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={newSectorHigh}
                  onChange={(e) => setNewSectorHigh(e.target.checked)}
                />
                Secteur à fort intérêt (+8 pts scoring)
              </label>
            </form>
            <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto text-xs">
              {settings.sectors.map((s) => (
                <div key={s.id} className="py-2 flex items-center justify-between gap-2">
                  <span className="truncate">{s.name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void fetch(`/api/settings/sectors/${s.id}`, {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ highInterest: !s.highInterest }),
                        }).then(loadSettings)
                      }
                      className={`text-[11px] font-mono ${s.highInterest ? 'text-blue-700 font-semibold' : 'text-slate-400'}`}
                    >
                      {s.highInterest ? '+8 pts' : 'standard'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void fetch(`/api/settings/sectors/${s.id}`, { method: 'DELETE' }).then(loadSettings)}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Keywords */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Mots-clés ({settings.keywords.length})</h2>
            <form onSubmit={addKeyword} className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newKeyword}
                  onChange={(e) => setNewKeyword(e.target.value)}
                  placeholder="Mot-clé SEO local..."
                  className="flex-1 text-xs border border-slate-200 rounded px-2.5 py-1.5"
                />
                <button type="submit" className="px-2.5 py-1.5 bg-slate-900 text-white rounded text-xs">
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex gap-2">
                <select
                  value={newKeywordCity}
                  onChange={(e) => setNewKeywordCity(e.target.value)}
                  className="flex-1 text-xs border border-slate-200 rounded px-2 py-1 bg-white"
                >
                  {settings.cities.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
                <select
                  value={newKeywordLang}
                  onChange={(e) => setNewKeywordLang(e.target.value as SupportedLanguage)}
                  className="w-24 text-xs border border-slate-200 rounded px-2 py-1 bg-white"
                >
                  <option value="fr">FR</option>
                  <option value="ar">AR</option>
                  <option value="darija">Darija</option>
                </select>
              </div>
            </form>
            <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto text-xs">
              {settings.keywords.map((k) => (
                <div key={k.id} className="py-2 flex items-center justify-between gap-2">
                  <span className="truncate">{k.keyword} <span className="text-slate-400">· {k.city}</span></span>
                  <button
                    type="button"
                    onClick={() => void fetch(`/api/settings/keywords/${k.id}`, { method: 'DELETE' }).then(loadSettings)}
                    className="text-slate-400 hover:text-red-600 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Suppression List */}
      {settings && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">
            Liste de suppression — Loi 09-08 ({settings.suppressionList.length})
          </h2>
          {settings.suppressionList.length === 0 ? (
            <p className="text-xs text-slate-500">Aucune entreprise exclue pour le moment.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {settings.suppressionList.map((s) => (
                <div key={s.id} className="py-2 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-medium text-slate-900">{s.companyName || s.normalizedDomain || s.normalizedPhone}</span>
                    <span className="text-slate-500 ml-2">· {s.reason}</span>
                  </div>
                  <span className="font-mono text-slate-500">{s.createdAt.slice(0, 10)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
