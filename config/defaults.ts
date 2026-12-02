export interface DefaultCity {
  name: string;
  region: string;
  lat: number;
  lng: number;
}

export const DEFAULT_CITIES: DefaultCity[] = [
  { name: 'Casablanca', region: 'Casablanca-Settat', lat: 33.5731, lng: -7.5898 },
  { name: 'Rabat', region: 'Rabat-Salé-Kénitra', lat: 34.0209, lng: -6.8416 },
  { name: 'Marrakech', region: 'Marrakech-Safi', lat: 31.6295, lng: -7.9811 },
  { name: 'Tanger', region: 'Tanger-Tétouan-Al Hoceïma', lat: 35.7595, lng: -5.834 },
  { name: 'Agadir', region: 'Souss-Massa', lat: 30.4278, lng: -9.5981 },
  { name: 'Fès', region: 'Fès-Meknès', lat: 34.0181, lng: -5.0078 },
  { name: 'Meknès', region: 'Fès-Meknès', lat: 33.873, lng: -5.5407 },
  { name: 'Oujda', region: 'Oriental', lat: 34.6814, lng: -1.9086 },
];

export interface DefaultSector {
  name: string;
  highInterest: boolean;
  placesQueryHint: string;
}

export const DEFAULT_SECTORS: DefaultSector[] = [
  { name: 'Assurance & Courtage', highInterest: true, placesQueryHint: 'assurance agence assurance courtier mutuelle' },
  { name: 'Clinique & Cabinet médical', highInterest: true, placesQueryHint: 'clinique cabinet médical dentiste' },
  { name: 'Immobilier & Promotion', highInterest: true, placesQueryHint: 'agence immobilière promoteur' },
  { name: 'Hôtellerie & Riad', highInterest: true, placesQueryHint: 'hôtel riad maison d hôtes' },
  { name: 'Restauration & Traiteur', highInterest: false, placesQueryHint: 'restaurant traiteur café' },
  { name: 'E-commerce & Retail', highInterest: true, placesQueryHint: 'boutique magasin showroom' },
  { name: 'Cabinet comptable & Juridique', highInterest: true, placesQueryHint: 'cabinet comptable avocat notaire' },
  { name: 'BTP & Architecture', highInterest: true, placesQueryHint: 'architecte entreprise construction btp' },
  { name: 'Automobile & Location', highInterest: false, placesQueryHint: 'location voiture garage concessionnaire' },
  { name: 'Beauté & Bien-être', highInterest: false, placesQueryHint: 'spa salon beauté esthétique' },
  { name: 'Éducation & Formation', highInterest: false, placesQueryHint: 'école privée centre formation' },
];

export const DEFAULT_KEYWORDS: Array<{ keyword: string; city: string; language: 'fr' | 'ar' | 'darija' }> = [
  { keyword: 'agence assurance Casablanca', city: 'Casablanca', language: 'fr' },
  { keyword: 'création site web Casablanca', city: 'Casablanca', language: 'fr' },
  { keyword: 'agence web Rabat', city: 'Rabat', language: 'fr' },
  { keyword: 'référencement local Marrakech', city: 'Marrakech', language: 'fr' },
  { keyword: 'site e-commerce Tanger', city: 'Tanger', language: 'fr' },
  { keyword: 'audit SEO Agadir', city: 'Agadir', language: 'fr' },
  { keyword: 'gestion fiche Google Business Fès', city: 'Fès', language: 'fr' },
  { keyword: 'تصميم مواقع إلكترونية الدار البيضاء', city: 'Casablanca', language: 'ar' },
  { keyword: 'agence digitale Meknès', city: 'Meknès', language: 'fr' },
];

export const DEFAULT_AGENCY_NAME = process.env.AGENCY_NAME || 'Atlas Digital Maroc';
