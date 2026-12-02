import { escapeCsvCell } from '../middleware/security.ts';
import type { Prospect } from '../../shared/types.ts';
import { isCandidateSuppressed, type SuppressionRecord } from './deduplication.ts';

export function exportProspectsToCsv(
  prospectList: Prospect[],
  suppressionEntries: SuppressionRecord[]
): { csv: string; exportedCount: number; excludedCount: number } {
  const headers = [
    'ID',
    'Entreprise',
    'Secteur',
    'Ville',
    'Pays',
    'Adresse',
    'Site web',
    'Téléphone pro',
    'Email pro public',
    'Score commercial /100',
    'Confiance',
    'Service recommandé',
    'Problème principal',
    'Source publique',
    'Date collecte',
    'Statut',
    'Mode Démo',
  ];

  const rows: string[] = [headers.map(escapeCsvCell).join(',')];
  let exportedCount = 0;
  let excludedCount = 0;

  for (const p of prospectList) {
    if (
      p.do_not_contact ||
      p.status === 'ne plus contacter' ||
      isCandidateSuppressed(p, suppressionEntries)
    ) {
      excludedCount += 1;
      continue;
    }

    const row = [
      p.id,
      p.company_name,
      p.sector,
      p.city,
      p.country,
      p.address ?? '',
      p.website ?? '',
      p.professional_phone ?? '',
      p.professional_email ?? '',
      p.commercial_score,
      `${p.confidence_level} (${p.confidence_score}%)`,
      p.recommended_service,
      p.detected_needs[0] ?? '',
      p.public_source_url,
      p.collection_date,
      p.status,
      p.is_demo ? 'DÉMO' : 'RÉEL',
    ];
    rows.push(row.map(escapeCsvCell).join(','));
    exportedCount += 1;
  }

  return {
    csv: `\uFEFF${rows.join('\n')}`,
    exportedCount,
    excludedCount,
  };
}

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((ch === ',' || ch === ';') && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}
