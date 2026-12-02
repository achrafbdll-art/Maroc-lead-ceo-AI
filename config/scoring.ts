export interface ScoringCriterionConfig {
  key:
    | 'no_website'
    | 'outdated_site'
    | 'not_mobile_friendly'
    | 'poor_local_visibility'
    | 'no_form_or_whatsapp'
    | 'weak_gbp'
    | 'high_interest_sector'
    | 'confirmed_activity'
    | 'public_contact_quality';
  label: string;
  maxPoints: number;
}

export const SCORING_GRID: ScoringCriterionConfig[] = [
  { key: 'no_website', label: 'Absence de site web', maxPoints: 25 },
  { key: 'outdated_site', label: 'Site ancien / non maintenu', maxPoints: 10 },
  { key: 'not_mobile_friendly', label: 'Non adapté mobile', maxPoints: 10 },
  { key: 'poor_local_visibility', label: 'Mauvaise visibilité locale', maxPoints: 10 },
  { key: 'no_form_or_whatsapp', label: 'Pas de formulaire ni WhatsApp', maxPoints: 8 },
  { key: 'weak_gbp', label: 'Faible présence Google Business Profile', maxPoints: 7 },
  { key: 'high_interest_sector', label: 'Secteur à fort intérêt', maxPoints: 8 },
  { key: 'confirmed_activity', label: 'Activité réelle confirmée', maxPoints: 12 },
  { key: 'public_contact_quality', label: 'Qualité des coordonnées pro publiques', maxPoints: 10 },
];

export const SCORING_TOTAL_MAX = 100;
