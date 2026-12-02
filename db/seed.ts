import crypto from 'node:crypto';
import { count } from 'drizzle-orm';
import { DEFAULT_AGENCY_NAME, DEFAULT_CITIES, DEFAULT_KEYWORDS, DEFAULT_SECTORS } from '../config/defaults.ts';
import { computeCommercialScore } from '../server/orchestrator/scoringEngine.ts';
import { db } from './index.ts';
import {
  approvals,
  audits,
  cities,
  contentDrafts,
  gscMetrics,
  keywords,
  messages,
  prospectHistory,
  prospects,
  sectors,
  seoRecommendations,
} from './schema.ts';

interface DemoSeedSpec {
  companyName: string;
  sector: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  website: string | null;
  phone: string | null;
  email: string | null;
  rating: number | null;
  reviewCount: number | null;
  websiteQuality: 'faible' | 'moyenne' | 'bonne' | 'inconnue';
  isOutdatedSite: boolean | null;
  isMobileFriendly: boolean | null;
  hasContactForm: boolean | null;
  hasWhatsappLink: boolean | null;
  poorLocalVisibility: boolean | null;
  status: string;
  confidenceScore: number;
  confidenceLevel: 'élevé' | 'moyen' | 'faible';
}

const DEMO_PROSPECTS: DemoSeedSpec[] = [
  {
    companyName: 'Clinique Dentaire Maarif Sourire [DÉMO]',
    sector: 'Clinique & Cabinet médical',
    city: 'Casablanca',
    address: '42 Boulevard Zerktouni, Maârif, Casablanca',
    lat: 33.5869,
    lng: -7.6324,
    website: null,
    phone: '+212 522 25 48 10',
    email: null,
    rating: 4.3,
    reviewCount: 11,
    websiteQuality: 'inconnue',
    isOutdatedSite: null,
    isMobileFriendly: null,
    hasContactForm: false,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'validé',
    confidenceScore: 86,
    confidenceLevel: 'élevé',
  },
  {
    companyName: 'Résidence Atlas Immobilier [DÉMO]',
    sector: 'Immobilier & Promotion',
    city: 'Casablanca',
    address: '118 Boulevard d’Anfa, Casablanca',
    lat: 33.5912,
    lng: -7.6388,
    website: 'https://residence-atlas-demo.ma',
    phone: '+212 522 39 12 44',
    email: 'contact@residence-atlas-demo.ma',
    rating: 3.7,
    reviewCount: 9,
    websiteQuality: 'faible',
    isOutdatedSite: true,
    isMobileFriendly: false,
    hasContactForm: true,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'message préparé',
    confidenceScore: 91,
    confidenceLevel: 'élevé',
  },
  {
    companyName: 'Cabinet Maître Benjelloun & Associés [DÉMO]',
    sector: 'Cabinet comptable & Juridique',
    city: 'Casablanca',
    address: '19 Rue d’Alger, Gautier, Casablanca',
    lat: 33.5887,
    lng: -7.6249,
    website: 'https://cabinet-benjelloun-demo.ma',
    phone: '+212 522 27 80 15',
    email: 'accueil@cabinet-benjelloun-demo.ma',
    rating: 4.6,
    reviewCount: 22,
    websiteQuality: 'moyenne',
    isOutdatedSite: false,
    isMobileFriendly: true,
    hasContactForm: true,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'nouveau',
    confidenceScore: 88,
    confidenceLevel: 'élevé',
  },
  {
    companyName: 'Dar Al Amal Artisanat & Déco [DÉMO]',
    sector: 'E-commerce & Retail',
    city: 'Casablanca',
    address: '74 Avenue 2 Mars, Casablanca',
    lat: 33.5734,
    lng: -7.6097,
    website: null,
    phone: '+212 661 42 19 88',
    email: null,
    rating: 4.5,
    reviewCount: 31,
    websiteQuality: 'inconnue',
    isOutdatedSite: null,
    isMobileFriendly: null,
    hasContactForm: false,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'nouveau',
    confidenceScore: 79,
    confidenceLevel: 'moyen',
  },
  {
    companyName: 'Agdal Ortho Centre Médical [DÉMO]',
    sector: 'Clinique & Cabinet médical',
    city: 'Rabat',
    address: '28 Avenue Fal Ould Oumeir, Agdal, Rabat',
    lat: 33.9985,
    lng: -6.8489,
    website: 'https://agdal-ortho-demo.ma',
    phone: '+212 537 68 14 20',
    email: 'rdv@agdal-ortho-demo.ma',
    rating: 4.1,
    reviewCount: 14,
    websiteQuality: 'faible',
    isOutdatedSite: true,
    isMobileFriendly: false,
    hasContactForm: false,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'validé',
    confidenceScore: 90,
    confidenceLevel: 'élevé',
  },
  {
    companyName: 'Fiduciaire Bouregreg Expertise [DÉMO]',
    sector: 'Cabinet comptable & Juridique',
    city: 'Rabat',
    address: '9 Rue Patrice Lumumba, Hassan, Rabat',
    lat: 34.0169,
    lng: -6.8321,
    website: null,
    phone: '+212 537 70 45 92',
    email: 'direction@fiduciaire-bouregreg-demo.ma',
    rating: 4.2,
    reviewCount: 6,
    websiteQuality: 'inconnue',
    isOutdatedSite: null,
    isMobileFriendly: null,
    hasContactForm: false,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'nouveau',
    confidenceScore: 84,
    confidenceLevel: 'élevé',
  },
  {
    companyName: 'Hay Riad Architecture & Ingénierie [DÉMO]',
    sector: 'BTP & Architecture',
    city: 'Rabat',
    address: 'Lot 14 Avenue Annakhil, Hay Riad, Rabat',
    lat: 33.9614,
    lng: -6.8672,
    website: 'https://hayriad-archi-demo.ma',
    phone: '+212 537 56 89 01',
    email: 'studio@hayriad-archi-demo.ma',
    rating: 4.8,
    reviewCount: 19,
    websiteQuality: 'moyenne',
    isOutdatedSite: false,
    isMobileFriendly: true,
    hasContactForm: true,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'contacté manuellement',
    confidenceScore: 93,
    confidenceLevel: 'élevé',
  },
  {
    companyName: 'Riad Zitoun Palais & Spa [DÉMO]',
    sector: 'Hôtellerie & Riad',
    city: 'Marrakech',
    address: 'Derb Sidi Bouloukate, Médina, Marrakech',
    lat: 31.6226,
    lng: -7.9862,
    website: 'https://riad-zitoun-demo.ma',
    phone: '+212 524 38 71 22',
    email: 'booking@riad-zitoun-demo.ma',
    rating: 4.4,
    reviewCount: 52,
    websiteQuality: 'faible',
    isOutdatedSite: true,
    isMobileFriendly: false,
    hasContactForm: true,
    hasWhatsappLink: false,
    poorLocalVisibility: false,
    status: 'message préparé',
    confidenceScore: 89,
    confidenceLevel: 'élevé',
  },
  {
    companyName: 'Gueliz Prestige Immo [DÉMO]',
    sector: 'Immobilier & Promotion',
    city: 'Marrakech',
    address: '65 Avenue Mohammed V, Guéliz, Marrakech',
    lat: 31.6348,
    lng: -8.0082,
    website: null,
    phone: '+212 661 88 23 14',
    email: null,
    rating: 3.9,
    reviewCount: 8,
    websiteQuality: 'inconnue',
    isOutdatedSite: null,
    isMobileFriendly: null,
    hasContactForm: false,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'validé',
    confidenceScore: 82,
    confidenceLevel: 'élevé',
  },
  {
    companyName: 'Saveurs de la Palmeraie Traiteur [DÉMO]',
    sector: 'Restauration & Traiteur',
    city: 'Marrakech',
    address: 'Route de Fès Km 4, Marrakech',
    lat: 31.6512,
    lng: -7.9458,
    website: null,
    phone: '+212 524 30 92 17',
    email: 'devis@palmeraie-traiteur-demo.ma',
    rating: 4.7,
    reviewCount: 28,
    websiteQuality: 'inconnue',
    isOutdatedSite: null,
    isMobileFriendly: null,
    hasContactForm: false,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'nouveau',
    confidenceScore: 76,
    confidenceLevel: 'moyen',
  },
  {
    companyName: 'Hammam & Spa Majorelle [DÉMO]',
    sector: 'Beauté & Bien-être',
    city: 'Marrakech',
    address: '12 Rue Yves Saint Laurent, Marrakech',
    lat: 31.6416,
    lng: -8.0029,
    website: 'https://spa-majorelle-demo.ma',
    phone: '+212 524 31 09 55',
    email: 'contact@spa-majorelle-demo.ma',
    rating: 4.6,
    reviewCount: 64,
    websiteQuality: 'bonne',
    isOutdatedSite: false,
    isMobileFriendly: true,
    hasContactForm: true,
    hasWhatsappLink: true,
    poorLocalVisibility: true,
    status: 'à vérifier',
    confidenceScore: 68,
    confidenceLevel: 'moyen',
  },
  {
    companyName: 'Détroit Logistique & BTP Tanger [DÉMO]',
    sector: 'BTP & Architecture',
    city: 'Tanger',
    address: 'Zone Industrielle Gzenaya, Lot 23, Tanger',
    lat: 35.7163,
    lng: -5.9102,
    website: null,
    phone: '+212 539 39 40 12',
    email: null,
    rating: 4.0,
    reviewCount: 5,
    websiteQuality: 'inconnue',
    isOutdatedSite: null,
    isMobileFriendly: null,
    hasContactForm: false,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'nouveau',
    confidenceScore: 78,
    confidenceLevel: 'moyen',
  },
  {
    companyName: 'Clinique Ophtalmologique du Nord [DÉMO]',
    sector: 'Clinique & Cabinet médical',
    city: 'Tanger',
    address: '33 Boulevard Pasteur, Tanger',
    lat: 35.7806,
    lng: -5.8106,
    website: 'https://ophtalmo-nord-demo.ma',
    phone: '+212 539 94 21 67',
    email: 'secretariat@ophtalmo-nord-demo.ma',
    rating: 4.4,
    reviewCount: 18,
    websiteQuality: 'faible',
    isOutdatedSite: true,
    isMobileFriendly: false,
    hasContactForm: false,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'validé',
    confidenceScore: 92,
    confidenceLevel: 'élevé',
  },
  {
    companyName: 'Cap Spartel Location Auto [DÉMO]',
    sector: 'Automobile & Location',
    city: 'Tanger',
    address: '8 Avenue Mohammed VI, Corniche, Tanger',
    lat: 35.7745,
    lng: -5.7921,
    website: 'https://spartel-rentcar-demo.ma',
    phone: '+212 661 19 74 03',
    email: 'resa@spartel-rentcar-demo.ma',
    rating: 4.1,
    reviewCount: 27,
    websiteQuality: 'moyenne',
    isOutdatedSite: false,
    isMobileFriendly: true,
    hasContactForm: true,
    hasWhatsappLink: true,
    poorLocalVisibility: true,
    status: 'intéressé',
    confidenceScore: 87,
    confidenceLevel: 'élevé',
  },
  {
    companyName: 'Souss Argan Coopérative Boutique [DÉMO]',
    sector: 'E-commerce & Retail',
    city: 'Agadir',
    address: '15 Avenue Hassan II, Agadir',
    lat: 30.4214,
    lng: -9.5931,
    website: 'https://souss-argan-demo.ma',
    phone: '+212 528 84 62 10',
    email: 'export@souss-argan-demo.ma',
    rating: 4.5,
    reviewCount: 34,
    websiteQuality: 'faible',
    isOutdatedSite: true,
    isMobileFriendly: false,
    hasContactForm: false,
    hasWhatsappLink: true,
    poorLocalVisibility: true,
    status: 'message préparé',
    confidenceScore: 85,
    confidenceLevel: 'élevé',
  },
  {
    companyName: 'Marina Bay Hôtel Agadir [DÉMO]',
    sector: 'Hôtellerie & Riad',
    city: 'Agadir',
    address: 'Boulevard du 20 Août, Secteur Balnéaire, Agadir',
    lat: 30.4092,
    lng: -9.6025,
    website: 'https://marinabay-agadir-demo.ma',
    phone: '+212 528 82 44 90',
    email: 'hotel@marinabay-agadir-demo.ma',
    rating: 3.8,
    reviewCount: 41,
    websiteQuality: 'moyenne',
    isOutdatedSite: true,
    isMobileFriendly: true,
    hasContactForm: true,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'nouveau',
    confidenceScore: 83,
    confidenceLevel: 'élevé',
  },
  {
    companyName: 'Cabinet Kiné Talborjt [DÉMO]',
    sector: 'Clinique & Cabinet médical',
    city: 'Agadir',
    address: '47 Rue du 29 Février, Talborjt, Agadir',
    lat: 30.4271,
    lng: -9.5892,
    website: null,
    phone: '+212 528 84 11 38',
    email: null,
    rating: 4.8,
    reviewCount: 12,
    websiteQuality: 'inconnue',
    isOutdatedSite: null,
    isMobileFriendly: null,
    hasContactForm: false,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'nouveau',
    confidenceScore: 74,
    confidenceLevel: 'moyen',
  },
  {
    companyName: 'Riad El Batha Fès [DÉMO]',
    sector: 'Hôtellerie & Riad',
    city: 'Fès',
    address: '14 Derb Tazi, Batha, Fès',
    lat: 34.0617,
    lng: -4.9808,
    website: null,
    phone: '+212 535 63 51 82',
    email: 'contact@riadelbatha-demo.ma',
    rating: 4.6,
    reviewCount: 25,
    websiteQuality: 'inconnue',
    isOutdatedSite: null,
    isMobileFriendly: null,
    hasContactForm: false,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'validé',
    confidenceScore: 88,
    confidenceLevel: 'élevé',
  },
  {
    companyName: 'Institut Fès Langues & Management [DÉMO]',
    sector: 'Éducation & Formation',
    city: 'Fès',
    address: '89 Avenue des FAR, Ville Nouvelle, Fès',
    lat: 34.0347,
    lng: -4.9998,
    website: 'https://fes-management-demo.ma',
    phone: '+212 535 62 09 41',
    email: 'admissions@fes-management-demo.ma',
    rating: 4.0,
    reviewCount: 13,
    websiteQuality: 'faible',
    isOutdatedSite: true,
    isMobileFriendly: false,
    hasContactForm: true,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'nouveau',
    confidenceScore: 81,
    confidenceLevel: 'élevé',
  },
  {
    companyName: 'Saïss Promotion Immobilière [DÉMO]',
    sector: 'Immobilier & Promotion',
    city: 'Fès',
    address: '21 Avenue Allal Ben Abdellah, Fès',
    lat: 34.0391,
    lng: -5.0044,
    website: null,
    phone: null,
    email: 'info@saiss-immo-demo.ma',
    rating: 3.6,
    reviewCount: 4,
    websiteQuality: 'inconnue',
    isOutdatedSite: null,
    isMobileFriendly: null,
    hasContactForm: false,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'à vérifier',
    confidenceScore: 54,
    confidenceLevel: 'faible',
  },
  {
    companyName: 'Zitouna Céramique & Zellige [DÉMO]',
    sector: 'E-commerce & Retail',
    city: 'Meknès',
    address: 'Zone Artisanale Sidi Baba, Meknès',
    lat: 33.8935,
    lng: -5.5473,
    website: null,
    phone: '+212 535 52 84 19',
    email: null,
    rating: 4.7,
    reviewCount: 17,
    websiteQuality: 'inconnue',
    isOutdatedSite: null,
    isMobileFriendly: null,
    hasContactForm: false,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'nouveau',
    confidenceScore: 77,
    confidenceLevel: 'moyen',
  },
  {
    companyName: 'Clinique Vétérinaire Ismaïlia [DÉMO]',
    sector: 'Clinique & Cabinet médical',
    city: 'Meknès',
    address: '10 Boulevard Mohammed V, Hamria, Meknès',
    lat: 33.8962,
    lng: -5.5529,
    website: 'https://veto-ismailia-demo.ma',
    phone: '+212 535 51 22 76',
    email: 'cabinet@veto-ismailia-demo.ma',
    rating: 4.4,
    reviewCount: 29,
    websiteQuality: 'moyenne',
    isOutdatedSite: false,
    isMobileFriendly: true,
    hasContactForm: false,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'réponse reçue',
    confidenceScore: 90,
    confidenceLevel: 'élevé',
  },
  {
    companyName: 'Oriental Bâtiment & Matériaux [DÉMO]',
    sector: 'BTP & Architecture',
    city: 'Oujda',
    address: 'Route de Sidi Yahya, Quartier Industriel, Oujda',
    lat: 34.6682,
    lng: -1.9154,
    website: null,
    phone: '+212 536 68 41 05',
    email: null,
    rating: 4.2,
    reviewCount: 7,
    websiteQuality: 'inconnue',
    isOutdatedSite: null,
    isMobileFriendly: null,
    hasContactForm: false,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'nouveau',
    confidenceScore: 75,
    confidenceLevel: 'moyen',
  },
  {
    companyName: 'Cabinet Comptable Al Sharq [DÉMO]',
    sector: 'Cabinet comptable & Juridique',
    city: 'Oujda',
    address: '56 Boulevard Mohammed V, Oujda',
    lat: 34.6852,
    lng: -1.9102,
    website: 'https://alsharq-compta-demo.ma',
    phone: '+212 536 70 18 33',
    email: 'contact@alsharq-compta-demo.ma',
    rating: 4.5,
    reviewCount: 10,
    websiteQuality: 'faible',
    isOutdatedSite: true,
    isMobileFriendly: false,
    hasContactForm: false,
    hasWhatsappLink: false,
    poorLocalVisibility: true,
    status: 'nouveau',
    confidenceScore: 86,
    confidenceLevel: 'élevé',
  },
  {
    companyName: 'Bistro La Corniche Ain Diab [DÉMO]',
    sector: 'Restauration & Traiteur',
    city: 'Casablanca',
    address: 'Boulevard de la Corniche, Ain Diab, Casablanca',
    lat: 33.5966,
    lng: -7.6695,
    website: 'https://corniche-bistro-demo.ma',
    phone: '+212 522 79 34 11',
    email: 'reservation@corniche-bistro-demo.ma',
    rating: 4.2,
    reviewCount: 95,
    websiteQuality: 'bonne',
    isOutdatedSite: false,
    isMobileFriendly: true,
    hasContactForm: true,
    hasWhatsappLink: true,
    poorLocalVisibility: false,
    status: 'non intéressé',
    confidenceScore: 94,
    confidenceLevel: 'élevé',
  },
];

function buildOutreachMessage(companyName: string, city: string, recommendedService: string, agencyName: string) {
  return `Bonjour l'équipe de ${companyName},\n\nEn effectuant une analyse de visibilité digitale locale à ${city}, nous avons remarqué une belle opportunité de croissance concernant votre présence en ligne (${recommendedService.toLowerCase()}).\n\nNotre agence ${agencyName} accompagne des entreprises marocaines pour générer davantage d'appels et de demandes qualifiées via Google et le web.\n\nSouhaitez-vous recevoir un mini-audit gratuit sans engagement ?\n\nBien cordialement,\n${agencyName}\n\n---\nConformément à la Loi 09-08 (CNDP), ce message est adressé à titre professionnel sur la base de coordonnées publiques. Pour ne plus être contacté, répondez simplement « STOP » ou demandez votre retrait.`;
}

export function seedDatabaseIfEmpty(): void {
  const [{ value: cityCount }] = db.select({ value: count() }).from(cities).all();
  const now = new Date().toISOString();

  if (cityCount === 0) {
    for (const c of DEFAULT_CITIES) {
      db.insert(cities)
        .values({
          id: crypto.randomUUID(),
          name: c.name,
          region: c.region,
          lat: c.lat,
          lng: c.lng,
        })
        .run();
    }
  }

  const [{ value: sectorCount }] = db.select({ value: count() }).from(sectors).all();
  const highInterestSet = new Set(DEFAULT_SECTORS.filter((s) => s.highInterest).map((s) => s.name));
  if (sectorCount === 0) {
    for (const s of DEFAULT_SECTORS) {
      db.insert(sectors)
        .values({
          id: crypto.randomUUID(),
          name: s.name,
          highInterest: s.highInterest,
          placesQueryHint: s.placesQueryHint,
        })
        .run();
    }
  }

  const [{ value: kwCount }] = db.select({ value: count() }).from(keywords).all();
  if (kwCount === 0) {
    for (const k of DEFAULT_KEYWORDS) {
      db.insert(keywords)
        .values({
          id: crypto.randomUUID(),
          keyword: k.keyword,
          city: k.city,
          language: k.language,
          createdAt: now,
        })
        .run();
    }
  }

  const [{ value: prospectCount }] = db.select({ value: count() }).from(prospects).all();
  if (prospectCount > 0) return;

  const createdProspectIds: string[] = [];

  for (let i = 0; i < DEMO_PROSPECTS.length; i++) {
    const spec = DEMO_PROSPECTS[i];
    const id = `demo-prospect-${String(i + 1).padStart(2, '0')}`;
    createdProspectIds.push(id);
    const sourceUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${spec.companyName} ${spec.city}`)}`;

    const scored = computeCommercialScore({
      hasWebsite: Boolean(spec.website),
      website: spec.website,
      websiteQuality: spec.websiteQuality,
      isOutdatedSite: spec.isOutdatedSite,
      isMobileFriendly: spec.isMobileFriendly,
      hasContactForm: spec.hasContactForm,
      hasWhatsappLink: spec.hasWhatsappLink,
      poorLocalVisibility: spec.poorLocalVisibility,
      gbpRating: spec.rating,
      gbpReviewCount: spec.reviewCount,
      hasGooglePlaceId: true,
      isHighInterestSector: highInterestSet.has(spec.sector),
      sectorName: spec.sector,
      confirmedActivity: true,
      professionalPhone: spec.phone,
      professionalEmail: spec.email,
      publicSourceUrl: sourceUrl,
    });

    const msgText = buildOutreachMessage(spec.companyName, spec.city, scored.recommendedService, DEFAULT_AGENCY_NAME);

    db.insert(prospects)
      .values({
        id,
        companyName: spec.companyName,
        sector: spec.sector,
        city: spec.city,
        country: 'Maroc',
        address: spec.address,
        lat: spec.lat,
        lng: spec.lng,
        googlePlaceId: `DEMO_PLACE_${i + 1}`,
        rating: spec.rating,
        userRatingCount: spec.reviewCount,
        website: spec.website,
        professionalPhone: spec.phone,
        professionalEmail: spec.email,
        publicSourceUrl: sourceUrl,
        collectionDate: now,
        hasWebsite: Boolean(spec.website),
        websiteQuality: spec.websiteQuality,
        commercialScore: scored.totalScore,
        scoreBreakdownJson: JSON.stringify(scored.breakdown),
        confidenceScore: spec.confidenceScore,
        confidenceLevel: spec.confidenceLevel,
        detectedNeedsJson: JSON.stringify(scored.detectedNeeds),
        recommendedService: scored.recommendedService,
        personalizedMessage: msgText,
        status: spec.status,
        requiresHumanVerification: spec.confidenceLevel === 'faible' || spec.status === 'à vérifier',
        doNotContact: false,
        isDemo: true,
        uncertaintiesJson: JSON.stringify(
          spec.website
            ? ['Données issues du jeu de démonstration DÉMO (audit réel disponible sur URL publique).']
            : ['Aucun site web public détecté ; audit technique HTML non applicable.', 'Jeu de données fictives DÉMO.']
        ),
        createdAt: now,
        updatedAt: now,
      })
      .run();

    db.insert(prospectHistory)
      .values({
        id: crypto.randomUUID(),
        prospectId: id,
        action: 'Import initial DÉMO',
        previousStatus: null,
        newStatus: spec.status,
        note: 'Prospect fictif chargé pour démonstration du pipeline et du scoring déterministe.',
        actor: 'seed-system',
        createdAt: now,
      })
      .run();

    db.insert(audits)
      .values({
        id: crypto.randomUUID(),
        prospectId: id,
        url: spec.website,
        sourceMode: 'mock',
        performanceMobile: spec.website ? (spec.websiteQuality === 'faible' ? 42 : spec.websiteQuality === 'moyenne' ? 67 : 88) : null,
        performanceDesktop: spec.website ? (spec.websiteQuality === 'faible' ? 58 : spec.websiteQuality === 'moyenne' ? 79 : 94) : null,
        seoScore: spec.website ? (spec.websiteQuality === 'faible' ? 49 : 74) : null,
        hasHttps: spec.website ? spec.website.startsWith('https://') : null,
        isMobileFriendly: spec.isMobileFriendly,
        hasContactForm: spec.hasContactForm,
        hasWhatsappLink: spec.hasWhatsappLink,
        titleTag: spec.website ? `${spec.companyName.replace(' [DÉMO]', '')} - ${spec.city}` : null,
        metaDescription: spec.website && spec.websiteQuality !== 'faible' ? `Services ${spec.sector} à ${spec.city}.` : null,
        issuesJson: JSON.stringify(scored.detectedNeeds),
        recommendationsJson: JSON.stringify([scored.recommendedService, 'Optimiser les signaux locaux Google Business Profile']),
        uncertaintiesJson: JSON.stringify(['Audit de démonstration MOCK — relancer un audit en direct si URL réelle.']),
        analyzedAt: now,
      })
      .run();

    // Create 3-channel drafts
    db.insert(messages)
      .values([
        {
          id: crypto.randomUUID(),
          prospectId: id,
          channel: 'email',
          subject: `Opportunité visibilité locale à ${spec.city} — ${spec.companyName.replace(' [DÉMO]', '')}`,
          body: msgText,
          status: 'brouillon',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: crypto.randomUUID(),
          prospectId: id,
          channel: 'whatsapp',
          subject: null,
          body: `Bonjour, ici ${DEFAULT_AGENCY_NAME}. Nous avons analysé votre présence locale à ${spec.city} et identifié 2 leviers rapides (${scored.recommendedService}). Puis-je vous partager le récapitulatif ? (Répondez STOP pour ne plus être contacté — Loi 09-08)`,
          status: 'brouillon',
          createdAt: now,
          updatedAt: now,
        },
        {
          id: crypto.randomUUID(),
          prospectId: id,
          channel: 'linkedin',
          subject: null,
          body: `Bonjour, en tant qu'agence digitale au Maroc (${DEFAULT_AGENCY_NAME}), nous accompagnons des acteurs du secteur ${spec.sector} à ${spec.city}. Ravi d'échanger avec vous sur votre visibilité locale.`,
          status: 'brouillon',
          createdAt: now,
          updatedAt: now,
        },
      ])
      .run();
  }

  // Seed initial SEO recommendations & content drafts
  db.insert(seoRecommendations)
    .values([
      {
        id: crypto.randomUUID(),
        prospectId: createdProspectIds[0],
        url: null,
        keyword: 'clinique dentaire Maârif Casablanca',
        city: 'Casablanca',
        language: 'fr',
        searchIntent: 'Transactionnelle locale (prise de rendez-vous)',
        priority: 'haute',
        recommendedPage: '/clinique-dentaire-maarif-casablanca',
        secondaryKeywordsJson: JSON.stringify(['dentiste Maârif', 'implant dentaire Casablanca', 'urgence dentaire Casablanca']),
        contentOutlineJson: JSON.stringify([
          'H1 : Soins dentaires & implantologie au cœur du Maârif à Casablanca',
          'H2 : Nos spécialités (orthodontie, esthétique, urgences)',
          'H2 : Accès, horaires et prise de rendez-vous WhatsApp',
          'H2 : FAQ patients (tarifs, mutuelles CNOPS/AMO)',
        ]),
        technicalActionsJson: JSON.stringify(['Créer un site rapide HTTPS < 2s LCP', 'Ajouter Schema.org Dentist + LocalBusiness', 'Bouton d’appel et WhatsApp sticky mobile']),
        localSeoActionsJson: JSON.stringify(['Optimiser la fiche Google Business Profile avec photos du cabinet', 'Inscrire le cabinet sur annuaires médicaux marocains légitimes']),
        gbpActionsJson: JSON.stringify(['Catégorie principale : Clinique dentaire', 'Publier 2 posts GBP/mois sur l’hygiène bucco-dentaire']),
        humanReviewRequired: true,
        uncertaintiesJson: JSON.stringify(['Volumes de recherche exacts non connectés (GSC en mode MOCK).']),
        createdAt: now,
      },
    ])
    .run();

  db.insert(contentDrafts)
    .values({
      id: crypto.randomUUID(),
      prospectId: createdProspectIds[1],
      title: 'Page locale : Investir dans l’immobilier neuf à Anfa, Casablanca',
      channel: 'page_locale',
      language: 'fr',
      body: 'Brouillon éditorial SEO local (à valider avant publication) :\n\nDécouvrez nos résidences sélectionnées sur le Boulevard d’Anfa à Casablanca. Proximité tramway, écoles internationales et accompagnement notarial complet.\n\n[Section CTA WhatsApp & formulaire de visite privée]',
      status: 'brouillon',
      uncertaintiesJson: JSON.stringify(['Vérifier les programmes immobiliers disponibles auprès du client avant publication.']),
      createdAt: now,
    })
    .run();

  // Seed pending approvals for Human Validation Center
  db.insert(approvals)
    .values([
      {
        id: crypto.randomUUID(),
        prospectId: createdProspectIds[0],
        actionType: 'campagne_prospection',
        title: 'Valider brouillon de prospection — Clinique Dentaire Maarif Sourire [DÉMO]',
        summary: 'Score 75/100 · Absence de site web détectée à Casablanca. Préparation manuelle Email + WhatsApp conforme Loi 09-08.',
        payloadJson: JSON.stringify({ prospectId: createdProspectIds[0], channel: 'whatsapp', city: 'Casablanca' }),
        status: 'pending',
        reviewerNote: null,
        createdAt: now,
        decidedAt: null,
      },
      {
        id: crypto.randomUUID(),
        prospectId: createdProspectIds[1],
        actionType: 'publication_contenu',
        title: 'Approuver brouillon page locale SEO — Résidence Atlas Immobilier [DÉMO]',
        summary: 'Brouillon généré pour le mot-clé « immobilier neuf Anfa Casablanca ». Statut actuel : brouillon.',
        payloadJson: JSON.stringify({ prospectId: createdProspectIds[1], keyword: 'immobilier neuf Anfa Casablanca' }),
        status: 'pending',
        reviewerNote: null,
        createdAt: now,
        decidedAt: null,
      },
      {
        id: crypto.randomUUID(),
        prospectId: createdProspectIds[19],
        actionType: 'validation_prospect',
        title: 'Vérifier fiche à confiance faible — Saïss Promotion Immobilière [DÉMO]',
        summary: 'Confiance 54/100 (faible) : téléphone public manquant, seulement 4 avis GBP.',
        payloadJson: JSON.stringify({ prospectId: createdProspectIds[19], confidence: 54 }),
        status: 'pending',
        reviewerNote: null,
        createdAt: now,
        decidedAt: null,
      },
    ])
    .run();

  // Seed GSC / GA4 demo time series (6 months)
  const months = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
  const demoSeries = [
    { city: 'Casablanca', keyword: 'création site web Casablanca', baseImp: 1450, baseClicks: 68, basePos: 14.2 },
    { city: 'Rabat', keyword: 'agence web Rabat', baseImp: 920, baseClicks: 44, basePos: 11.8 },
    { city: 'Marrakech', keyword: 'référencement local Marrakech', baseImp: 780, baseClicks: 39, basePos: 9.6 },
    { city: 'Tanger', keyword: 'site e-commerce Tanger', baseImp: 640, baseClicks: 29, basePos: 12.4 },
  ];

  for (let m = 0; m < months.length; m++) {
    for (const s of demoSeries) {
      const imp = Math.round(s.baseImp * (1 + m * 0.14));
      const clicks = Math.round(s.baseClicks * (1 + m * 0.18));
      const ctr = Number(((clicks / imp) * 100).toFixed(2));
      const pos = Number(Math.max(2.1, s.basePos - m * 1.1).toFixed(1));
      const conversions = Math.max(2, Math.round(clicks * 0.12));
      db.insert(gscMetrics)
        .values({
          id: crypto.randomUUID(),
          city: s.city,
          keyword: s.keyword,
          date: `${months[m]}-01`,
          impressions: imp,
          clicks,
          ctr,
          position: pos,
          conversions,
          source: 'mock',
        })
        .run();
    }
  }
}
