export function normalizeCompanyName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(sarl|sarlau|sa|sas|sasu|ste|societe|ets|etablissement|cabinet|groupe)\b/g, ' ')
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeMoroccanPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let digits = phone.replace(/[^\d+]/g, '');
  if (!digits) return null;

  if (digits.startsWith('00212')) {
    digits = `+212${digits.slice(5)}`;
  } else if (digits.startsWith('212') && digits.length >= 11) {
    digits = `+${digits}`;
  } else if (digits.startsWith('0') && digits.length === 10) {
    digits = `+212${digits.slice(1)}`;
  } else if (digits.startsWith('+2120') && digits.length >= 13) {
    digits = `+212${digits.slice(5)}`;
  }

  const cleanDigits = digits.replace(/\D/g, '');
  if (cleanDigits.length < 8) return null;
  return digits.startsWith('+') ? digits : `+${cleanDigits}`;
}

export function normalizeDomain(urlOrDomain: string | null | undefined): string | null {
  if (!urlOrDomain) return null;
  const trimmed = urlOrDomain.trim().toLowerCase();
  if (!trimmed) return null;
  try {
    const withProtocol = trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return trimmed.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0] || null;
  }
}

export interface SuppressionCandidate {
  company_name?: string | null;
  website?: string | null;
  professional_phone?: string | null;
  professional_email?: string | null;
}

export interface SuppressionRecord {
  normalizedDomain: string | null;
  normalizedPhone: string | null;
  normalizedEmail: string | null;
  normalizedName: string | null;
}

export function isCandidateSuppressed(
  candidate: SuppressionCandidate,
  suppressionEntries: SuppressionRecord[]
): boolean {
  const dom = normalizeDomain(candidate.website);
  const phone = normalizeMoroccanPhone(candidate.professional_phone);
  const email = candidate.professional_email?.trim().toLowerCase() || null;
  const name = candidate.company_name ? normalizeCompanyName(candidate.company_name) : null;

  for (const entry of suppressionEntries) {
    if (dom && entry.normalizedDomain && dom === entry.normalizedDomain) return true;
    if (phone && entry.normalizedPhone && phone === entry.normalizedPhone) return true;
    if (email && entry.normalizedEmail && email === entry.normalizedEmail) return true;
    if (name && entry.normalizedName && name.length > 3 && name === entry.normalizedName) return true;
  }
  return false;
}

export interface DeduplicableProspect {
  company_name: string;
  city: string;
  website: string | null;
  professional_phone: string | null;
  professional_email?: string | null;
  confidence_score?: number;
}

export function findDuplicateMatch<T extends DeduplicableProspect>(
  candidate: DeduplicableProspect,
  existingList: T[]
): T | null {
  const cDomain = normalizeDomain(candidate.website);
  const cPhone = normalizeMoroccanPhone(candidate.professional_phone);
  const cName = normalizeCompanyName(candidate.company_name);
  const cCity = candidate.city.trim().toLowerCase();

  for (const existing of existingList) {
    const eDomain = normalizeDomain(existing.website);
    if (cDomain && eDomain && cDomain === eDomain) {
      return existing;
    }

    const ePhone = normalizeMoroccanPhone(existing.professional_phone);
    if (cPhone && ePhone && cPhone === ePhone) {
      return existing;
    }

    const eName = normalizeCompanyName(existing.company_name);
    const eCity = existing.city.trim().toLowerCase();
    if (cName && eName && cName === eName && cCity === eCity) {
      return existing;
    }
  }
  return null;
}
