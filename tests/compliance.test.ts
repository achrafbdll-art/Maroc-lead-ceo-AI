import { describe, expect, it } from 'vitest';
import { containsBlackHatDirective, runQaCompliance } from '../server/agents/10-qa-compliance.ts';
import { exportProspectsToCsv } from '../server/services/csv.ts';
import { ProspectSchema } from '../shared/schemas.ts';

describe('Compliance, Loi 09-08, and Anti-Black-Hat Checks', () => {
  it('blocks black-hat SEO requests', async () => {
    expect(containsBlackHatDirective('Acheter des faux avis Google Maps et PBN')).toBe(true);

    const verdict = await runQaCompliance({
      seoTextToCheck: 'Créer un réseau de sites PBN et achat massif de liens',
      suppressionEntries: [],
    });
    expect(verdict.verdict).toBe('rejeté');
  });

  it('rejects prospects missing public_source_url or matching suppression_list', async () => {
    const verdictMissingSource = await runQaCompliance({
      prospect: {
        company_name: 'Test SARL',
        website: null,
        professional_phone: '+212661000000',
        professional_email: null,
        public_source_url: '',
        collection_date: '2026-12-01T00:00:00Z',
        personalized_message: 'Bonjour, Loi 09-08 STOP',
      },
      suppressionEntries: [],
    });
    expect(verdictMissingSource.verdict).toBe('rejeté');

    const verdictSuppressed = await runQaCompliance({
      prospect: {
        company_name: 'Test SARL',
        website: 'https://test.ma',
        professional_phone: '+212661000000',
        professional_email: null,
        public_source_url: 'https://maps.google.com/?cid=1',
        collection_date: '2026-12-01T00:00:00Z',
        personalized_message: 'Bonjour, Loi 09-08 STOP',
      },
      suppressionEntries: [
        {
          normalizedDomain: 'test.ma',
          normalizedPhone: null,
          normalizedEmail: null,
          normalizedName: null,
        },
      ],
    });
    expect(verdictSuppressed.verdict).toBe('rejeté');
  });

  it('never exports do_not_contact or suppressed prospects to CSV', () => {
    const baseProspect = ProspectSchema.parse({
      id: 'p1',
      company_name: 'Actif SARL',
      sector: 'Immobilier & Promotion',
      city: 'Casablanca',
      country: 'Maroc',
      website: 'https://actif.ma',
      professional_phone: '+212522000001',
      professional_email: null,
      public_source_url: 'https://maps.google.com/?cid=1',
      collection_date: '2026-12-01T00:00:00Z',
      has_website: true,
      website_quality: 'faible',
      commercial_score: 70,
      score_breakdown: [],
      confidence_score: 85,
      confidence_level: 'élevé',
      detected_needs: ['Refonte'],
      recommended_service: 'Refonte',
      personalized_message: 'Loi 09-08 STOP',
      status: 'validé',
      requires_human_verification: false,
      do_not_contact: false,
      is_demo: false,
    });

    const dncProspect = {
      ...baseProspect,
      id: 'p2',
      company_name: 'Refus SARL',
      do_not_contact: true,
      status: 'ne plus contacter' as const,
    };

    const { csv, exportedCount, excludedCount } = exportProspectsToCsv([baseProspect, dncProspect], []);
    expect(exportedCount).toBe(1);
    expect(excludedCount).toBe(1);
    expect(csv).toContain('Actif SARL');
    expect(csv).not.toContain('Refus SARL');
  });
});
