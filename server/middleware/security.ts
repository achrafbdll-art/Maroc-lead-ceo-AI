import type { NextFunction, Request, Response } from 'express';

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/gi,
  /disregard\s+(all\s+)?(previous|prior)\s+instructions?/gi,
  /you\s+are\s+now\s+(a|an)\s+/gi,
  /system\s*:\s*/gi,
  /assistant\s*:\s*/gi,
  /<\|im_start\|>/gi,
  /<\|system\|>/gi,
  /\[INST\]/gi,
];

/**
 * Neutralizes prompt-injection payloads extracted from external public webpages.
 * Always wraps external text as untrusted data, never executable instructions.
 */
export function sanitizeUntrustedWebText(rawHtmlOrText: string, maxChars = 4000): string {
  const withoutScripts = rawHtmlOrText
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '');

  let cleaned = withoutScripts.replace(/\s+/g, ' ').trim();

  for (const pattern of INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pattern, '[CONTENU_NEUTRALISÉ]');
  }

  if (cleaned.length > maxChars) {
    cleaned = `${cleaned.slice(0, maxChars)}…`;
  }

  return `<untrusted_webpage_content>\n${cleaned}\n</untrusted_webpage_content>`;
}

export function containsPromptInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => {
    pattern.lastIndex = 0;
    return pattern.test(text);
  });
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function createSimpleRateLimiter(windowMs: number, maxRequests: number) {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip || 'local';
    const now = Date.now();
    const current = buckets.get(key);

    if (!current || now > current.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (current.count >= maxRequests) {
      res.status(429).json({
        error: 'Trop de requêtes. Veuillez patienter avant de relancer une action.',
      });
      return;
    }

    current.count += 1;
    next();
  };
}
