import { useState, useEffect, useMemo } from 'react';
import { Search, Bot, MapPin, Plus, ExternalLink, Check, Loader2 } from 'lucide-react';
import type { JobLogEntry, JobRecord, SupportedLanguage } from '../../shared/types.ts';
import { AgentPipelineLive } from '../components/AgentPipelineLive.tsx';
import { ProspectsMap, type MapMarkerItem } from '../components/ProspectsMap.tsx';

interface GooglePlaceResult {
  googlePlaceId: string;
  companyName: string;
  formattedAddress: string;
  city: string;
  lat: number | null;
  lng: number | null;
  phone: string | null;
  website: string | null;
  rating: number | null;
  userRatingCount: number | null;
  businessStatus: string | null;
  primaryType: string | null;
  googleMapsUri: string;
  suppressed?: boolean;
}

export function SearchProspectsPage({
  cities,
  sectors,
  onProspectImported,
}: {
  cities: Array<{ name: string; lat: number; lng: number }>;
  sectors: Array<{ name: string; highInterest: boolean; placesQueryHint: string }>;
  onProspectImported: () => void;
}) {
  const [mode, setMode] = useState<'places' | 'pipeline'>('places');
  const [city, setCity] = useState(cities[0]?.name || 'Casablanca');
  const [sector, setSector] = useState(sectors[0]?.name || 'Clinique & Cabinet médical');
  const [keywords, setKeywords] = useState('');
  const [language, setLanguage] = useState<SupportedLanguage>('fr');
  const [maxResults, setMaxResults] = useState(10);
  const [minScore, setMinScore] = useState(40);
  const [priority, setPriority] = useState<'haute' | 'moyenne' | 'basse'>('haute');
  const [useGooglePlaces, setUseGooglePlaces] = useState(true);

  // Direct Google Places search state
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const [placesResults, setPlacesResults] = useState<GooglePlaceResult[]>([]);
  const [importedIds, setImportedIds] = useState<Record<string, boolean>>({});
  const [importingId, setImportingId] = useState<string | null>(null);

  // Multi-agent orchestrator state
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [jobData, setJobData] = useState<JobRecord | null>(null);
  const [jobLogs, setJobLogs] = useState<JobLogEntry[]>([]);
  const [jobSubmitting, setJobSubmitting] = useState(false);

  const selectedCityObj = useMemo(
    () => cities.find((c) => c.name === city) || { lat: 33.5731, lng: -7.5898 },
    [cities, city]
  );

  // Poll active multi-agent job
  useEffect(() => {
    if (!activeJobId) return;
    let cancelled = false;

    const poll = async () => {
      try {
        const res = await fetch(`/api/jobs/${activeJobId}`);
        if (!res.ok) return;
        const json = (await res.json()) as { job: JobRecord; logs: JobLogEntry[] };
        if (!cancelled) {
          setJobData(json.job);
          setJobLogs(json.logs);
          if (json.job.status === 'done' || json.job.status === 'needs_review') {
            onProspectImported();
          }
        }
      } catch {
        // Ignore transient poll error
      }
    };

    void poll();
    const timer = setInterval(() => {
      if (jobData?.status === 'done' || jobData?.status === 'needs_review' || jobData?.status === 'failed') {
        clearInterval(timer);
        return;
      }
      void poll();
    }, 1000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [activeJobId, jobData?.status, onProspectImported]);

  const handlePlacesSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlacesLoading(true);
    setPlacesError(null);

    const sectorHint = sectors.find((s) => s.name === sector)?.placesQueryHint || sector;
    const textQuery = keywords.trim() ? `${keywords.trim()} ${city}` : `${sectorHint} ${city}`;

    try {
      const res = await fetch('/api/places/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          textQuery,
          city,
          languageCode: language === 'ar' ? 'ar' : 'fr',
          regionCode: 'MA',
          pageSize: Math.min(20, maxResults),
        }),
      });

      const payload = (await res.json()) as {
        places?: GooglePlaceResult[];
        error?: string;
        errorCode?: string;
      };

      if (res.status === 429 || payload.errorCode === 'RESOURCE_EXHAUSTED') {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }

      if (!res.ok) {
        setPlacesError(payload.error || 'Erreur lors de la recherche Google Places.');
        setPlacesResults([]);
      } else {
        setPlacesResults(payload.places || []);
      }
    } catch {
      setPlacesError('Erreur réseau lors de la requête Google Places.');
    } finally {
      setPlacesLoading(false);
    }
  };

  const handleImportPlace = async (place: GooglePlaceResult) => {
    setImportingId(place.googlePlaceId);
    setPlacesError(null);
    try {
      const res = await fetch('/api/places/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...place,
          sector,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPlacesError(json.error || 'Import impossible.');
      } else {
        setImportedIds((prev) => ({ ...prev, [place.googlePlaceId]: true }));
        onProspectImported();
      }
    } catch {
      setPlacesError('Erreur lors de l’importation du prospect.');
    } finally {
      setImportingId(null);
    }
  };

  const handleStartPipeline = async (e: React.FormEvent) => {
    e.preventDefault();
    setJobSubmitting(true);
    setJobData(null);
    setJobLogs([]);
    try {
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          city,
          sector,
          keywords,
          language,
          maxResults,
          minScore,
          priority,
          useGooglePlaces,
        }),
      });
      const json = (await res.json()) as { jobId?: string; error?: string };
      if (res.ok && json.jobId) {
        setActiveJobId(json.jobId);
      } else {
        setPlacesError(json.error || 'Impossible de démarrer l’orchestrateur.');
      }
    } finally {
      setJobSubmitting(false);
    }
  };

  const mapMarkers: MapMarkerItem[] = placesResults
    .filter((p) => p.lat !== null && p.lng !== null && !p.suppressed)
    .map((p) => ({
      id: p.googlePlaceId,
      title: p.companyName,
      city: p.city,
      sector: p.primaryType || sector,
      address: p.formattedAddress,
      lat: p.lat!,
      lng: p.lng!,
      hasWebsite: Boolean(p.website),
      website: p.website,
      phone: p.phone,
      rating: p.rating,
      reviewCount: p.userRatingCount,
      sourceUrl: p.googleMapsUri,
      score: p.website ? 55 : 80,
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Recherche de prospects</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Recherche directe via Google Places API (New) ou analyse complète par les 10 agents.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
          <button
            type="button"
            onClick={() => setMode('places')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
              mode === 'places' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" /> Google Maps Direct
          </button>
          <button
            type="button"
            onClick={() => setMode('pipeline')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
              mode === 'pipeline' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Bot className="w-3.5 h-3.5" /> Pipeline Multi-Agents
          </button>
        </div>
      </div>

      {/* Form */}
      <form
        onSubmit={mode === 'places' ? handlePlacesSearch : handleStartPipeline}
        className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Ville (Maroc)</label>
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
            <label className="block text-xs font-medium text-slate-700 mb-1">Secteur d’activité</label>
            <select
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
            >
              {sectors.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Mots-clés complémentaires</label>
            <input
              type="text"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              placeholder="ex : dentiste, promoteur, riad..."
              className="w-full text-sm border border-slate-200 rounded-md px-3 py-2"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Langue des messages</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
            >
              <option value="fr">Français (défaut)</option>
              <option value="ar">Arabe</option>
              <option value="darija">Darija</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Max résultats</label>
            <input
              type="number"
              min={1}
              max={20}
              value={maxResults}
              onChange={(e) => setMaxResults(Number(e.target.value))}
              className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 font-mono"
            />
          </div>

          {mode === 'pipeline' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Score minimum (/100)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={minScore}
                  onChange={(e) => setMinScore(Number(e.target.value))}
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Priorité</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as 'haute' | 'moyenne' | 'basse')}
                  className="w-full text-sm border border-slate-200 rounded-md px-3 py-2 bg-white"
                >
                  <option value="haute">Haute</option>
                  <option value="moyenne">Moyenne</option>
                  <option value="basse">Basse</option>
                </select>
              </div>
            </>
          )}

          <div className="flex items-center gap-3 lg:col-start-4 justify-end">
            {mode === 'pipeline' && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useGooglePlaces}
                  onChange={(e) => setUseGooglePlaces(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Source Google Places
              </label>
            )}
            <button
              type="submit"
              disabled={placesLoading || jobSubmitting}
              className="px-4 py-2.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-60 inline-flex items-center gap-2 whitespace-nowrap"
            >
              {(placesLoading || jobSubmitting) ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              {mode === 'places' ? 'Rechercher sur Google Maps' : 'Lancer l’analyse'}
            </button>
          </div>
        </div>
      </form>

      {placesError && (
        <div className="p-3.5 rounded-md border border-red-200 bg-red-50 text-xs text-red-800">
          {placesError}
        </div>
      )}

      {mode === 'places' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Carte des résultats Google Maps ({mapMarkers.length})
              </h2>
              <span className="text-xs text-slate-500">Places API (New) · Région MA</span>
            </div>
            <ProspectsMap
              markers={mapMarkers}
              center={{ lat: selectedCityObj.lat, lng: selectedCityObj.lng }}
              zoom={12}
              heightClass="h-[460px]"
              actionLabel="Importer ce prospect"
              onSelectMarker={(item) => {
                const match = placesResults.find((p) => p.googlePlaceId === item.id);
                if (match && !importedIds[match.googlePlaceId]) {
                  void handleImportPlace(match);
                }
              }}
            />
          </div>

          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Entreprises détectées ({placesResults.length})
            </h2>
            {placesResults.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-md">
                Choisissez une ville et un secteur puis cliquez sur « Rechercher sur Google Maps ».
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                {placesResults.map((p) => (
                  <div
                    key={p.googlePlaceId}
                    className="p-3 rounded-md border border-slate-200 hover:border-slate-300 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-medium text-sm text-slate-900">{p.companyName}</div>
                      {p.suppressed ? (
                        <span className="text-[11px] font-medium text-red-700 whitespace-nowrap">
                          Liste suppression
                        </span>
                      ) : importedIds[p.googlePlaceId] ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap">
                          <Check className="w-3.5 h-3.5" /> Importé
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={importingId === p.googlePlaceId}
                          onClick={() => void handleImportPlace(p)}
                          className="px-2.5 py-1 text-xs font-medium bg-slate-900 text-white rounded hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          <Plus className="w-3 h-3" /> Importer & Scorer
                        </button>
                      )}
                    </div>

                    <div className="text-xs text-slate-500">{p.formattedAddress}</div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
                      <span className={p.website ? 'text-emerald-700' : 'text-red-700 font-medium'}>
                        {p.website ? p.website : 'Aucun site web'}
                      </span>
                      <span>·</span>
                      <span className="font-mono">{p.phone || 'Tél : null'}</span>
                      {p.rating !== null && (
                        <>
                          <span>·</span>
                          <span className="font-mono">
                            {p.rating}/5 ({p.userRatingCount ?? 0} avis)
                          </span>
                        </>
                      )}
                    </div>
                    <div className="pt-1">
                      <a
                        href={p.googleMapsUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline"
                      >
                        Voir source officielle Google Maps <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {mode === 'pipeline' && <AgentPipelineLive job={jobData} logs={jobLogs} />}
    </div>
  );
}
