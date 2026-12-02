import { describe, expect, it } from 'vitest';
import {
  findDuplicateMatch,
  isCandidateSuppressed,
  normalizeDomain,
  normalizeMoroccanPhone,
} from '../server/services/deduplication.ts';

describe('Deduplication & Moroccan Normalization', () => {
  it('normalizes Moroccan phone formats to +212', () => {
    expect(normalizeMoroccanPhone('06 61 42 19 88')).toBe('+212661421988');
    expect(normalizeMoroccanPhone('00212 522 39 12 44')).toBe('+212522391244');
    expect(normalizeMoroccanPhone('+212 537 68 14 20')).toBe('+212537681420');
  });

  it('normalizes domains stripping protocol, www, and path', () => {
    expect(normalizeDomain('https://www.CliniqueAtlas.ma/contact')).toBe('cliniqueatlas.ma');
  });

  it('detects duplicates across domain or normalized +212 phone', () => {
    const existing = [
      {
        company_name: 'Clinique Atlas SARL',
        city: 'Casablanca',
        website: 'https://www.cliniqueatlas.ma',
        professional_phone: '+212522112233',
      },
    ];

    expect(
      findDuplicateMatch(
        {
          company_name: 'Autre Nom',
          city: 'Casablanca',
          website: 'http://cliniqueatlas.ma/a-propos',
          professional_phone: null,
        },
        existing
      )
    ).not.toBeNull();

    expect(
      findDuplicateMatch(
        {
          company_name: 'Autre Nom',
          city: 'Rabat',
          website: null,
          professional_phone: '05 22 11 22 33',
        },
        existing
      )
    ).not.toBeNull();
  });

  it('matches candidates against suppression_list', () => {
    const suppression = [
      {
        normalizedName: 'clinique maarif',
        normalizedDomain: 'maarif-demo.ma',
        normalizedPhone: '+212522998877',
        normalizedEmail: null,
      },
    ];

    expect(
      isCandidateSuppressed(
        {
          company_name: 'Clinique Maarif',
          website: null,
          professional_phone: '0522998877',
          professional_email: null,
        },
        suppression
      )
    ).toBe(true);
  });
});
