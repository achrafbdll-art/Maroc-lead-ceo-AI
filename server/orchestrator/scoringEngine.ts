import { SCORING_GRID } from '../../config/scoring.ts';
import type { ScoreBreakdownItem, WebsiteQuality } from '../../shared/types.ts';

export interface ScoringSignals {
  hasWebsite: boolean;
  website: string | null;
  websiteQuality: WebsiteQuality;
  isOutdatedSite: boolean | null;
  isMobileFriendly: boolean | null;
  hasContactForm: boolean | null;
  hasWhatsappLink: boolean | null;
  poorLocalVisibility: boolean | null;
  gbpRating: number | null;
  gbpReviewCount: number | null;
  hasGooglePlaceId: boolean;
  isHighInterestSector: boolean;
  sectorName: string;
  confirmedActivity: boolean | null;
  professionalPhone: string | null;
  professionalEmail: string | null;
  publicSourceUrl: string;
}

export interface DeterministicScoreResult {
  totalScore: number;
  breakdown: ScoreBreakdownItem[];
  detectedNeeds: string[];
  recommendedService: string;
}

export function computeCommercialScore(signals: ScoringSignals): DeterministicScoreResult {
  const breakdown: ScoreBreakdownItem[] = [];
  const detectedNeeds: string[] = [];

  for (const criterion of SCORING_GRID) {
    let points = 0;
    let evidence = 'Information insuffisante';
    let uncertain = false;

    switch (criterion.key) {
      case 'no_website': {
        if (!signals.hasWebsite || !signals.website) {
          points = criterion.maxPoints;
          evidence = `Aucun site web détecté sur la fiche publique (${signals.publicSourceUrl})`;
          detectedNeeds.push('Création de site vitrine / e-commerce professionnel');
        } else {
          points = 0;
          evidence = `Site web présent : ${signals.website}`;
        }
        break;
      }

      case 'outdated_site': {
        if (!signals.hasWebsite) {
          points = 0;
          evidence = 'Non applicable (absence de site web)';
        } else if (signals.isOutdatedSite === true || signals.websiteQuality === 'faible') {
          points = criterion.maxPoints;
          evidence = 'Design ou structure technique datée, maintenance requise';
          detectedNeeds.push('Refonte moderne et sécurisation HTTPS');
        } else if (signals.websiteQuality === 'moyenne') {
          points = Math.round(criterion.maxPoints * 0.5);
          evidence = 'Site fonctionnel mais perfectible (performance / UX)';
          detectedNeeds.push('Optimisation UX et modernisation');
        } else if (signals.websiteQuality === 'inconnue') {
          points = 4;
          uncertain = true;
          evidence = 'Qualité du site non vérifiée automatiquement';
        } else {
          points = 0;
          evidence = 'Site web moderne et maintenu';
        }
        break;
      }

      case 'not_mobile_friendly': {
        if (!signals.hasWebsite) {
          points = 0;
          evidence = 'Non applicable (absence de site web)';
        } else if (signals.isMobileFriendly === false) {
          points = criterion.maxPoints;
          evidence = 'Site non responsive ou score mobile faible';
          detectedNeeds.push('Adaptation mobile-first (responsive)');
        } else if (signals.isMobileFriendly === null) {
          points = 5;
          uncertain = true;
          evidence = 'Compatibilité mobile non confirmée';
        } else {
          points = 0;
          evidence = 'Affichage mobile validé';
        }
        break;
      }

      case 'poor_local_visibility': {
        if (signals.poorLocalVisibility === true) {
          points = criterion.maxPoints;
          evidence = 'Faible positionnement sur les requêtes locales de sa ville';
          detectedNeeds.push('Stratégie SEO local (pages ville + mots-clés)');
        } else if (signals.poorLocalVisibility === null) {
          points = 5;
          uncertain = true;
          evidence = 'Visibilité organique locale non mesurée';
        } else {
          points = 0;
          evidence = 'Visibilité locale correcte';
        }
        break;
      }

      case 'no_form_or_whatsapp': {
        if (!signals.hasWebsite) {
          points = criterion.maxPoints;
          evidence = 'Aucun canal de conversion web (pas de site, formulaire ni bouton WhatsApp)';
          detectedNeeds.push('Tunnel de conversion (formulaire + bouton WhatsApp Business)');
        } else if (signals.hasContactForm === false && signals.hasWhatsappLink === false) {
          points = criterion.maxPoints;
          evidence = 'Ni formulaire de devis ni lien WhatsApp détecté sur la page d’accueil';
          detectedNeeds.push('Ajout formulaire de contact & bouton WhatsApp');
        } else if (signals.hasContactForm === false || signals.hasWhatsappLink === false) {
          points = Math.round(criterion.maxPoints * 0.5);
          evidence = signals.hasContactForm
            ? 'Formulaire présent mais aucun bouton WhatsApp détecté'
            : 'WhatsApp présent mais aucun formulaire structuré détecté';
          detectedNeeds.push('Compléter les canaux de prise de contact');
        } else if (signals.hasContactForm === null && signals.hasWhatsappLink === null) {
          points = 4;
          uncertain = true;
          evidence = 'Présence formulaire / WhatsApp non inspectée';
        } else {
          points = 0;
          evidence = 'Formulaire et canal WhatsApp présents';
        }
        break;
      }

      case 'weak_gbp': {
        const reviews = signals.gbpReviewCount ?? 0;
        const rating = signals.gbpRating ?? 0;
        if (!signals.hasGooglePlaceId && signals.gbpReviewCount === null) {
          points = criterion.maxPoints;
          evidence = 'Fiche Google Business Profile absente ou non reliée';
          detectedNeeds.push('Création / optimisation Google Business Profile');
        } else if (reviews < 15 || (rating > 0 && rating < 4.0)) {
          points = criterion.maxPoints;
          evidence = `Fiche GBP peu optimisée (${reviews} avis${rating ? `, note ${rating}/5` : ''})`;
          detectedNeeds.push('Optimisation fiche Google Business Profile');
        } else if (reviews < 40) {
          points = Math.round(criterion.maxPoints * 0.5);
          evidence = `Présence GBP moyenne (${reviews} avis, note ${rating || 'N/A'}/5)`;
        } else {
          points = 0;
          evidence = `Fiche GBP active (${reviews} avis, note ${rating}/5)`;
        }
        break;
      }

      case 'high_interest_sector': {
        if (signals.isHighInterestSector) {
          points = criterion.maxPoints;
          evidence = `Secteur prioritaire à fort panier moyen : ${signals.sectorName}`;
        } else {
          points = 3;
          evidence = `Secteur standard : ${signals.sectorName}`;
        }
        break;
      }

      case 'confirmed_activity': {
        if (signals.confirmedActivity === true) {
          points = criterion.maxPoints;
          evidence = `Activité confirmée via source publique (${signals.publicSourceUrl})`;
        } else if (signals.confirmedActivity === null) {
          points = 6;
          uncertain = true;
          evidence = 'Activité récente à confirmer manuellement';
        } else {
          points = 0;
          evidence = 'Activité non confirmée';
        }
        break;
      }

      case 'public_contact_quality': {
        const hasPhone = Boolean(signals.professionalPhone);
        const hasEmail = Boolean(signals.professionalEmail);
        if (hasPhone && hasEmail) {
          points = criterion.maxPoints;
          evidence = 'Téléphone pro + email pro publics disponibles';
        } else if (hasPhone || hasEmail) {
          points = Math.round(criterion.maxPoints * 0.6);
          evidence = hasPhone
            ? 'Téléphone professionnel public disponible (email absent)'
            : 'Email professionnel public disponible (téléphone absent)';
        } else {
          points = 0;
          uncertain = true;
          evidence = 'Aucune coordonnée directe publique trouvée';
        }
        break;
      }
    }

    breakdown.push({
      key: criterion.key,
      label: criterion.label,
      points,
      maxPoints: criterion.maxPoints,
      evidence,
      uncertain,
    });
  }

  const totalScore = Math.min(
    100,
    breakdown.reduce((sum, item) => sum + item.points, 0)
  );

  let recommendedService = 'Audit SEO Local & Optimisation Google Business Profile';
  if (!signals.hasWebsite) {
    recommendedService = 'Création de site web + Google Business Profile + WhatsApp';
  } else if (signals.isOutdatedSite || signals.websiteQuality === 'faible') {
    recommendedService = 'Refonte web responsive + SEO local';
  } else if (signals.poorLocalVisibility) {
    recommendedService = 'Campagne SEO local & création de pages géolocalisées';
  }

  return {
    totalScore,
    breakdown,
    detectedNeeds: detectedNeeds.length > 0 ? detectedNeeds : ['Optimisation continue SEO local'],
    recommendedService,
  };
}
