import crypto from 'node:crypto';
import { count, eq, like } from 'drizzle-orm';
import { DEFAULT_CITIES, DEFAULT_KEYWORDS, DEFAULT_SECTORS } from '../config/defaults.ts';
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

function purgeLegacyDemoLeads(): void {
  // Ensure only real leads exist in database: remove any previously seeded demo prospects & linked records
  db.delete(prospects).where(eq(prospects.isDemo, true)).run();
  db.delete(prospects).where(like(prospects.id, 'demo-prospect-%')).run();
  db.delete(prospectHistory).where(like(prospectHistory.prospectId, 'demo-prospect-%')).run();
  db.delete(audits).where(like(audits.prospectId, 'demo-prospect-%')).run();
  db.delete(messages).where(like(messages.prospectId, 'demo-prospect-%')).run();
  db.delete(approvals).where(like(approvals.prospectId, 'demo-prospect-%')).run();
  db.delete(seoRecommendations).where(like(seoRecommendations.prospectId, 'demo-prospect-%')).run();
  db.delete(contentDrafts).where(like(contentDrafts.prospectId, 'demo-prospect-%')).run();
}

export function seedDatabaseIfEmpty(): void {
  const now = new Date().toISOString();

  // Remove any legacy demo/mock prospects so the app works exclusively with real leads
  purgeLegacyDemoLeads();

  // Idempotent seed of Moroccan reference cities
  for (const c of DEFAULT_CITIES) {
    db.insert(cities)
      .values({
        id: crypto.randomUUID(),
        name: c.name,
        region: c.region,
        lat: c.lat,
        lng: c.lng,
      })
      .onConflictDoNothing({ target: cities.name })
      .run();
  }

  // Idempotent seed of Moroccan sectors (ensures "Assurance & Courtage" is present in existing DBs too)
  for (const s of DEFAULT_SECTORS) {
    db.insert(sectors)
      .values({
        id: crypto.randomUUID(),
        name: s.name,
        highInterest: s.highInterest,
        placesQueryHint: s.placesQueryHint,
      })
      .onConflictDoNothing({ target: sectors.name })
      .run();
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

  // Keep SEO chart series initialized when Search Console OAuth is not connected
  const [{ value: metricsCount }] = db.select({ value: count() }).from(gscMetrics).all();
  if (metricsCount === 0) {
    const months = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
    const demoSeries = [
      { city: 'Casablanca', keyword: 'agence assurance Casablanca', baseImp: 1450, baseClicks: 68, basePos: 14.2 },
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
}
