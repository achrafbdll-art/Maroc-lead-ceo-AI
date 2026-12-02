import { DEFAULT_CITIES } from '../../config/defaults.ts';

export interface GooglePlaceLead {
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
}

export interface PlacesSearchResponse {
  places: GooglePlaceLead[];
  mode: 'google_places_api' | 'error';
  errorCode?: 'MISSING_KEY' | 'QUOTA_EXCEEDED' | 'UPSTREAM_ERROR';
  errorMessage?: string;
}

export function getGoogleMapsServerKey(): string | null {
  const candidates = [process.env.GOOGLE_MAPS_API_KEY, process.env.VITE_GOOGLE_MAPS_API_KEY];
  for (const raw of candidates) {
    const key = (raw || '').trim();
    if (!key) continue;
    if (/^(MY_|VOTRE_|CLE_|ID_|PLACEHOLDER|A_DEFINIR)/i.test(key)) continue;
    return key;
  }
  return null;
}

function inferCityFromAddress(address: string, fallbackCity?: string): string {
  for (const c of DEFAULT_CITIES) {
    if (address.toLowerCase().includes(c.name.toLowerCase())) {
      return c.name;
    }
  }
  return fallbackCity || 'Casablanca';
}

export async function searchGooglePlacesText(params: {
  textQuery: string;
  city?: string;
  languageCode?: string;
  regionCode?: string;
  pageSize?: number;
}): Promise<PlacesSearchResponse> {
  const apiKey = getGoogleMapsServerKey();
  if (!apiKey) {
    return {
      places: [],
      mode: 'error',
      errorCode: 'MISSING_KEY',
      errorMessage: 'Clé Google Maps Platform non configurée côté serveur.',
    };
  }

  const cityObj = params.city
    ? DEFAULT_CITIES.find((c) => c.name.toLowerCase() === params.city!.toLowerCase())
    : undefined;

  const body: Record<string, unknown> = {
    textQuery: params.city && !params.textQuery.toLowerCase().includes(params.city.toLowerCase())
      ? `${params.textQuery} ${params.city}, Maroc`
      : params.textQuery,
    languageCode: params.languageCode || 'fr',
    regionCode: (params.regionCode || 'MA').toUpperCase(),
    pageSize: Math.min(20, Math.max(1, params.pageSize || 12)),
  };

  if (cityObj && !params.textQuery.toLowerCase().includes(cityObj.name.toLowerCase())) {
    body.locationBias = {
      circle: {
        center: { latitude: cityObj.lat, longitude: cityObj.lng },
        radius: 25000.0,
      },
    };
  }

  const fieldMask = [
    'places.id',
    'places.displayName',
    'places.formattedAddress',
    'places.location',
    'places.googleMapsUri',
    'places.nationalPhoneNumber',
    'places.internationalPhoneNumber',
    'places.websiteUri',
    'places.rating',
    'places.userRatingCount',
    'places.businessStatus',
    'places.primaryTypeDisplayName',
  ].join(',');

  try {
    const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': fieldMask,
        'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
      },
      body: JSON.stringify(body),
    });

    if (response.status === 429) {
      return {
        places: [],
        mode: 'error',
        errorCode: 'QUOTA_EXCEEDED',
        errorMessage: 'Quota Google Maps Platform atteint (HTTP 429).',
      };
    }

    const payload = (await response.json()) as {
      places?: Array<{
        id?: string;
        displayName?: { text?: string };
        formattedAddress?: string;
        location?: { latitude?: number; longitude?: number };
        googleMapsUri?: string;
        nationalPhoneNumber?: string;
        internationalPhoneNumber?: string;
        websiteUri?: string;
        rating?: number;
        userRatingCount?: number;
        businessStatus?: string;
        primaryTypeDisplayName?: { text?: string };
      }>;
      error?: { status?: string; message?: string };
    };

    if (!response.ok || payload.error) {
      const status = payload.error?.status;
      if (status === 'RESOURCE_EXHAUSTED') {
        return {
          places: [],
          mode: 'error',
          errorCode: 'QUOTA_EXCEEDED',
          errorMessage: payload.error?.message || 'Quota Google Maps Platform dépassé.',
        };
      }
      return {
        places: [],
        mode: 'error',
        errorCode: 'UPSTREAM_ERROR',
        errorMessage: payload.error?.message || `Erreur Places API (${response.status})`,
      };
    }

    const rawPlaces = payload.places || [];
    const mapped: GooglePlaceLead[] = rawPlaces
      .filter((p) => p.id && p.displayName?.text)
      .map((p) => {
        const address = p.formattedAddress || `${params.city || 'Maroc'}`;
        return {
          googlePlaceId: p.id!,
          companyName: p.displayName!.text!,
          formattedAddress: address,
          city: inferCityFromAddress(address, params.city),
          lat: typeof p.location?.latitude === 'number' ? p.location.latitude : null,
          lng: typeof p.location?.longitude === 'number' ? p.location.longitude : null,
          phone: p.internationalPhoneNumber || p.nationalPhoneNumber || null,
          website: p.websiteUri || null,
          rating: typeof p.rating === 'number' ? p.rating : null,
          userRatingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
          businessStatus: p.businessStatus || null,
          primaryType: p.primaryTypeDisplayName?.text || null,
          googleMapsUri:
            p.googleMapsUri ||
            `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(p.id!)}`,
        };
      });

    return {
      places: mapped,
      mode: 'google_places_api',
    };
  } catch (err) {
    return {
      places: [],
      mode: 'error',
      errorCode: 'UPSTREAM_ERROR',
      errorMessage: err instanceof Error ? err.message : 'Erreur réseau Places API',
    };
  }
}
