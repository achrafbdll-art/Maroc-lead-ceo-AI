import { useState, useCallback, useEffect } from 'react';
import {
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin } from 'lucide-react';

type AdvancedMarkerAnchor = ReturnType<typeof useAdvancedMarkerRef>[1];

export interface MapMarkerItem {
  id: string;
  title: string;
  city: string;
  sector?: string;
  address?: string | null;
  lat: number;
  lng: number;
  score?: number;
  hasWebsite?: boolean;
  website?: string | null;
  phone?: string | null;
  rating?: number | null;
  reviewCount?: number | null;
  sourceUrl?: string;
  isDemo?: boolean;
  imported?: boolean;
}

interface ProspectsMapProps {
  markers: MapMarkerItem[];
  center?: { lat: number; lng: number };
  zoom?: number;
  heightClass?: string;
  onSelectMarker?: (item: MapMarkerItem) => void;
  actionLabel?: string;
}

function MapCameraSync({ center, zoom }: { center: { lat: number; lng: number }; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    if (map) {
      map.setCenter(center);
      map.setZoom(zoom);
    }
  }, [map, center.lat, center.lng, zoom]);
  return null;
}

function MarkerNode({
  item,
  isSelected,
  onSelect,
}: {
  item: MapMarkerItem;
  isSelected: boolean;
  onSelect: (item: MapMarkerItem, marker: AdvancedMarkerAnchor) => void;
}) {
  const [markerRef, markerEl] = useAdvancedMarkerRef();

  const isHighOpportunity = (item.score ?? 0) >= 65 || item.hasWebsite === false;
  const bg = isSelected
    ? '#0f172a'
    : isHighOpportunity
    ? '#dc2626'
    : (item.score ?? 50) >= 45
    ? '#1d4ed8'
    : '#059669';
  const border = isSelected ? '#020617' : '#ffffff';

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: item.lat, lng: item.lng }}
      title={item.title}
      onClick={() => onSelect(item, markerEl)}
    >
      <Pin background={bg} borderColor={border} glyphColor="#ffffff" scale={isSelected ? 1.2 : 1.0} />
    </AdvancedMarker>
  );
}

export function ProspectsMap({
  markers,
  center = { lat: 33.5731, lng: -7.5898 },
  zoom = 6,
  heightClass = 'h-[440px]',
  onSelectMarker,
  actionLabel = 'Ouvrir la fiche',
}: ProspectsMapProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  const [selectedItem, setSelectedItem] = useState<MapMarkerItem | null>(null);
  const [selectedAnchor, setSelectedAnchor] = useState<AdvancedMarkerAnchor>(null);

  const handleMarkerClick = useCallback(
    (item: MapMarkerItem, markerEl: AdvancedMarkerAnchor) => {
      setSelectedItem(item);
      setSelectedAnchor(markerEl);
    },
    []
  );

  if (!apiKey) {
    return (
      <div
        className={`${heightClass} w-full rounded-lg border border-slate-200 bg-slate-50 flex flex-col items-center justify-center p-6 text-center`}
      >
        <MapPin className="w-8 h-8 text-slate-400 mb-2" />
        <p className="text-sm font-medium text-slate-800">Carte Google Maps en attente de clé</p>
        <p className="text-xs text-slate-500 mt-1 max-w-md">
          Configurez VITE_GOOGLE_MAPS_API_KEY pour afficher la carte interactive et les marqueurs AdvancedMarker.
        </p>
      </div>
    );
  }

  return (
    <div className={`${heightClass} w-full rounded-lg overflow-hidden border border-slate-200 bg-slate-100 relative`}>
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={center}
        defaultZoom={zoom}
        gestureHandling="greedy"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <MapCameraSync center={center} zoom={zoom} />
        {markers.map((item) => (
          <MarkerNode
            key={item.id}
            item={item}
            isSelected={selectedItem?.id === item.id}
            onSelect={handleMarkerClick}
          />
        ))}

        {selectedItem && selectedAnchor && (
          <InfoWindow anchor={selectedAnchor} onCloseClick={() => setSelectedItem(null)} maxWidth={290}>
            <div className="p-1 text-slate-900 space-y-1.5">
              <div className="font-semibold text-sm leading-snug">{selectedItem.title}</div>
              <div className="text-xs text-slate-500">
                {selectedItem.city}
                {selectedItem.sector ? ` · ${selectedItem.sector}` : ''}
                {selectedItem.isDemo ? ' · DÉMO' : ''}
              </div>
              {selectedItem.address && (
                <div className="text-xs text-slate-600">{selectedItem.address}</div>
              )}
              <div className="text-xs flex flex-wrap gap-x-3 gap-y-1 pt-1 border-t border-slate-100">
                {typeof selectedItem.score === 'number' && (
                  <span className="font-mono font-medium text-slate-900">
                    Score {selectedItem.score}/100
                  </span>
                )}
                <span className={selectedItem.hasWebsite ? 'text-emerald-700' : 'text-red-700 font-medium'}>
                  {selectedItem.hasWebsite ? 'Site web présent' : 'Sans site web'}
                </span>
                {typeof selectedItem.rating === 'number' && (
                  <span className="text-slate-600">
                    Note {selectedItem.rating}/5 ({selectedItem.reviewCount ?? 0} avis)
                  </span>
                )}
              </div>
              {selectedItem.phone && (
                <div className="text-xs font-mono text-slate-700">{selectedItem.phone}</div>
              )}
              <div className="flex items-center justify-between gap-2 pt-1.5">
                {selectedItem.sourceUrl && (
                  <a
                    href={selectedItem.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline"
                  >
                    Google Maps <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                {onSelectMarker && (
                  <button
                    type="button"
                    onClick={() => onSelectMarker(selectedItem)}
                    className="px-2.5 py-1 text-xs font-medium bg-slate-900 text-white rounded hover:bg-slate-800 whitespace-nowrap"
                  >
                    {actionLabel}
                  </button>
                )}
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );
}
