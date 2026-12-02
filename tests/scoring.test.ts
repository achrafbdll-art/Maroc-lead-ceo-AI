import { describe, expect, it } from 'vitest';
import { SCORING_GRID, SCORING_TOTAL_MAX } from '../config/scoring.ts';
import { computeCommercialScore } from '../server/orchestrator/scoringEngine.ts';

describe('Deterministic Commercial Scoring Engine', () => {
  it('sums maxPoints in SCORING_GRID strictly to 100', () => {
    const sum = SCORING_GRID.reduce((acc, item) => acc + item.maxPoints, 0);
    expect(sum).toBe(SCORING_TOTAL_MAX);
  });

  it('produces identical reproducible scores for identical inputs', () => {
    const signals = {
      hasWebsite: false,
      website: null,
      websiteQuality: 'inconnue' as const,
      isOutdatedSite: null,
      isMobileFriendly: null,
      hasContactForm: false,
      hasWhatsappLink: false,
      poorLocalVisibility: true,
      gbpRating: 4.1,
      gbpReviewCount: 8,
      hasGooglePlaceId: true,
      isHighInterestSector: true,
      sectorName: 'Clinique & Cabinet médical',
      confirmedActivity: true,
      professionalPhone: '+212 522 25 48 10',
      professionalEmail: null,
      publicSourceUrl: 'https://www.google.com/maps/place/?q=place_id:test',
    };

    const run1 = computeCommercialScore(signals);
    const run2 = computeCommercialScore(signals);

    expect(run1.totalScore).toBe(run2.totalScore);
    expect(run1.breakdown).toEqual(run2.breakdown);
    expect(run1.totalScore).toBeGreaterThanOrEqual(70);
    expect(run1.totalScore).toBeLessThanOrEqual(100);
  });
});
