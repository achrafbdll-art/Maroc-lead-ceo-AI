export interface RobotsCheckResult {
  allowed: boolean;
  reason: string;
}

export async function checkRobotsTxtAllowed(targetUrl: string): Promise<RobotsCheckResult> {
  try {
    const parsed = new URL(targetUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { allowed: false, reason: 'Protocole non autorisé' };
    }

    const robotsUrl = `${parsed.origin}/robots.txt`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    const res = await fetch(robotsUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'MarocLeadSeoBot/1.0 (+https://example.ma/confidentialite)' },
    });
    clearTimeout(timer);

    if (!res.ok) {
      return { allowed: true, reason: 'Aucun robots.txt bloquant détecté' };
    }

    const txt = await res.text();
    const lines = txt.split(/\r?\n/);
    let appliesToAll = false;
    const pathToCheck = parsed.pathname || '/';

    for (const rawLine of lines) {
      const line = rawLine.split('#')[0].trim();
      if (!line) continue;
      const lower = line.toLowerCase();
      if (lower.startsWith('user-agent:')) {
        const ua = line.slice('user-agent:'.length).trim();
        appliesToAll = ua === '*';
      } else if (appliesToAll && lower.startsWith('disallow:')) {
        const disallowedPath = line.slice('disallow:'.length).trim();
        if (disallowedPath === '/' || (disallowedPath && pathToCheck.startsWith(disallowedPath))) {
          return {
            allowed: false,
            reason: `Accès refusé par robots.txt (Disallow: ${disallowedPath})`,
          };
        }
      }
    }

    return { allowed: true, reason: 'Autorisé par robots.txt' };
  } catch {
    return { allowed: true, reason: 'robots.txt inaccessible (vérification prudente)' };
  }
}
