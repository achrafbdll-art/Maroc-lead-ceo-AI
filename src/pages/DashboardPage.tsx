import { useState, useMemo } from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
import type { GscMetricEntry, Prospect } from '../../shared/types.ts';
import { ProspectsMap, type MapMarkerItem } from '../components/ProspectsMap.tsx';
import { SeoChart } from '../components/SeoChart.tsx';

export interface DashboardData {
  kpis: {
    totalProspects: number;
    toContactCount: number;
    highPriorityCount: number;
    campaignsInPrepCount: number;
    trackedKeywordsCount: number;
    trackedCitiesCount: number;
    pendingApprovalsCount: number;
  };
  seoSummary: {
    totalImpressions: number;
    totalClicks: number;
    avgPosition: number;
    totalConversions: number;
    topCities: Array<{ city: string; clicks: number; conversions: number }>;
    uncertainties: string[];
  };
  metrics: GscMetricEntry[];
  mapProspects: Prospect[];
}

export function DashboardPage({
  data,
  cities,
  onNavigate,
  onOpenProspect,
}: {
  data: DashboardData | null;
  cities: Array<{ name: string; lat: number; lng: number }>;
  onNavigate: (tab: string) => void;
  onOpenProspect: (id: string) => void;
}) {
  const [selectedCity, setSelectedCity] = useState<string>('Toutes');

  const filteredMapMarkers: MapMarkerItem[] = useMemo(() => {
    if (!data) return [];
    return data.mapProspects
      .filter((p) => p.lat !== null && p.lng !== null)
      .filter((p) => selectedCity === 'Toutes' || p.city === selectedCity)
      .map((p) => ({
        id: p.id,
        title: p.company_name,
        city: p.city,
        sector: p.sector,
        address: p.address,
        lat: p.lat!,
        lng: p.lng!,
        score: p.commercial_score,
        hasWebsite: p.has_website,
        website: p.website,
        phone: p.professional_phone,
        rating: p.rating,
        reviewCount: p.user_rating_count,
        sourceUrl: p.public_source_url,
        isDemo: p.is_demo,
      }));
  }, [data, selectedCity]);

  const mapCenter = useMemo(() => {
    if (selectedCity !== 'Toutes') {
      const c = cities.find((city) => city.name === selectedCity);
      if (c) return { lat: c.lat, lng: c.lng };
    }
    return { lat: 32.8, lng: -6.8 };
  }, [selectedCity, cities]);

  if (!data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-24 rounded-lg border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
        <div className="h-96 rounded-lg border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Tableau de bord</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Vue d’ensemble de la prospection B2B locale et des performances SEO au Maroc.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('approvals')}
            className="px-3.5 py-2 text-xs font-medium border border-slate-200 bg-white text-slate-700 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            Validations en attente ({data.kpis.pendingApprovalsCount})
          </button>
          <button
            type="button"
            onClick={() => onNavigate('search')}
            className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            Lancer une recherche Maps <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Total prospects</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {data.kpis.totalProspects}
          </div>
          <div className="text-xs text-slate-500 mt-1">En base locale</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">À contacter</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {data.kpis.toContactCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">Nouveaux / validés / préparés</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Prioritaires (score ≥ 65)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
            {data.kpis.highPriorityCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">Forte opportunité web/SEO</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Campagnes en préparation</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {data.kpis.campaignsInPrepCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">Envoi manuel uniquement</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Mots-clés / Villes suivis</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {data.kpis.trackedKeywordsCount} / {data.kpis.trackedCitiesCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">Maroc local</div>
        </div>
      </div>

      {/* Google Maps + SEO Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-blue-700" /> Carte Google Maps des prospects
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Rouge : priorité ≥ 65 ou sans site web · Bleu : score moyen · Vert : faible besoin
              </p>
            </div>
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="text-xs border border-slate-200 rounded-md px-2.5 py-1.5 bg-white text-slate-700"
            >
              <option value="Toutes">Toutes les villes ({data.mapProspects.length})</option>
              {cities.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <ProspectsMap
            markers={filteredMapMarkers}
            center={mapCenter}
            zoom={selectedCity === 'Toutes' ? 6 : 12}
            heightClass="h-[400px]"
            onSelectMarker={(item) => onOpenProspect(item.id)}
            actionLabel="Ouvrir la fiche"
          />
        </div>

        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Évolution SEO local</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Impressions, clics et conversions cumulés par mois
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('seo')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              Module SEO
            </button>
          </div>

          <SeoChart metrics={data.metrics} />

          <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-xs">
            <div>
              <div className="text-slate-500">Impressions</div>
              <div className="font-mono font-semibold text-slate-900 text-sm tabular-nums mt-0.5">
                {data.seoSummary.totalImpressions.toLocaleString('fr-FR')}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Clics totaux</div>
              <div className="font-mono font-semibold text-blue-700 text-sm tabular-nums mt-0.5">
                {data.seoSummary.totalClicks.toLocaleString('fr-FR')}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Position moy.</div>
              <div className="font-mono font-semibold text-slate-900 text-sm tabular-nums mt-0.5">
                {data.seoSummary.avgPosition}
              </div>
            </div>
          </div>

          {data.seoSummary.uncertainties.length > 0 && (
            <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-2">
              {data.seoSummary.uncertainties[0]}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
