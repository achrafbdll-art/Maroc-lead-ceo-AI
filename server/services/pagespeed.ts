import { sanitizeUntrustedWebText } from '../middleware/security.ts';
import { checkRobotsTxtAllowed } from './robots.ts';

export interface SiteAuditOutput {
  sourceMode: 'pagespeed_api' | 'html_fetch' | 'mock';
  performanceMobile: number | null;
  performanceDesktop: number | null;
  seoScore: number | null;
  hasHttps: boolean | null;
  isMobileFriendly: boolean | null;
  hasContactForm: boolean | null;
  hasWhatsappLink: boolean | null;
  titleTag: string | null;
  metaDescription: string | null;
  sanitizedExcerpt: string | null;
  issues: string[];
  recommendations: string[];
  uncertainties: string[];
}

export function isPageSpeedConfigured(): boolean {
  const k = (process.env.PAGESPEED_API_KEY || '').trim();
  if (!k) return false;
  if (/^(MY_|VOTRE_|CLE_|ID_|PLACEHOLDER|A_DEFINIR)/i.test(k)) return false;
  return true;
}

export async function auditPublicWebsite(url: string | null): Promise<SiteAuditOutput> {
  if (!url) {
    return {
      sourceMode: 'html_fetch',
      performanceMobile: null,
      performanceDesktop: null,
      seoScore: null,
      hasHttps: null,
      isMobileFriendly: null,
      hasContactForm: false,
      hasWhatsappLink: false,
      titleTag: null,
      metaDescription: null,
      sanitizedExcerpt: null,
      issues: ['Aucun site web renseigné sur les sources publiques'],
      recommendations: [
        'Créer un site vitrine rapide HTTPS orienté conversion locale',
        'Intégrer un formulaire simple et un bouton WhatsApp Business',
      ],
      uncertainties: ['Absence de site web : audit HTML/PageSpeed non applicable.'],
    };
  }

  const issues: string[] = [];
  const recommendations: string[] = [];
  const uncertainties: string[] = [];

  const hasHttps = url.startsWith('https://');
  if (!hasHttps) {
    issues.push('Absence de certificat HTTPS actif dans l’URL principale');
    recommendations.push('Activer SSL/HTTPS et redirection 301 HTTP → HTTPS');
  }

  let performanceMobile: number | null = null;
  let performanceDesktop: number | null = null;
  let seoScore: number | null = null;
  let sourceMode: 'pagespeed_api' | 'html_fetch' | 'mock' = 'html_fetch';

  if (isPageSpeedConfigured()) {
    try {
      const key = process.env.PAGESPEED_API_KEY!;
      const psiUrl = `https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(url)}&strategy=mobile&category=performance&category=seo&key=${encodeURIComponent(key)}`;
      const res = await fetch(psiUrl);
      if (res.ok) {
        const data = (await res.json()) as {
          lighthouseResult?: {
            categories?: {
              performance?: { score?: number };
              seo?: { score?: number };
            };
          };
        };
        const perf = data.lighthouseResult?.categories?.performance?.score;
        const seo = data.lighthouseResult?.categories?.seo?.score;
        if (typeof perf === 'number') performanceMobile = Math.round(perf * 100);
        if (typeof seo === 'number') seoScore = Math.round(seo * 100);
        sourceMode = 'pagespeed_api';
      } else {
        uncertainties.push(`PageSpeed API indisponible (HTTP ${res.status})`);
      }
    } catch {
      uncertainties.push('Erreur réseau lors de l’appel PageSpeed Insights');
    }
  } else {
    uncertainties.push('PAGESPEED_API_KEY non configurée : métriques Core Web Vitals non mesurées via PageSpeed.');
  }

  const robots = await checkRobotsTxtAllowed(url);
  if (!robots.allowed) {
    uncertainties.push(`Inspection HTML annulée : ${robots.reason}`);
    return {
      sourceMode,
      performanceMobile,
      performanceDesktop,
      seoScore,
      hasHttps,
      isMobileFriendly: null,
      hasContactForm: null,
      hasWhatsappLink: null,
      titleTag: null,
      metaDescription: null,
      sanitizedExcerpt: null,
      issues,
      recommendations: recommendations.length ? recommendations : ['Vérifier manuellement l’accessibilité du site'],
      uncertainties,
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'MarocLeadSeoBot/1.0' },
    });
    clearTimeout(timer);

    if (!res.ok) {
      uncertainties.push(`Réponse HTTP ${res.status} lors de la lecture publique de ${url}`);
      return {
        sourceMode: 'mock',
        performanceMobile,
        performanceDesktop,
        seoScore,
        hasHttps,
        isMobileFriendly: null,
        hasContactForm: null,
        hasWhatsappLink: null,
        titleTag: null,
        metaDescription: null,
        sanitizedExcerpt: null,
        issues: [...issues, `Site inaccessible ou erreur HTTP ${res.status}`],
        recommendations: [...recommendations, 'Vérifier l’hébergement et la disponibilité du domaine'],
        uncertainties,
      };
    }

    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const titleTag = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : null;

    const metaDescMatch =
      html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i) ||
      html.match(/<meta[^>]*content=["']([^"']*)["'][^>]*name=["']description["']/i);
    const metaDescription = metaDescMatch ? metaDescMatch[1].trim() : null;

    const isMobileFriendly = /<meta[^>]*name=["']viewport["']/i.test(html);
    const hasContactForm = /<form\b/i.test(html);
    const hasWhatsappLink = /(wa\.me\/|api\.whatsapp\.com|whatsapp)/i.test(html);

    if (!titleTag) issues.push('Balise <title> manquante');
    if (!metaDescription) issues.push('Meta description absente');
    if (!isMobileFriendly) {
      issues.push('Balise meta viewport absente (affichage mobile non optimisé)');
      recommendations.push('Rendre le site responsive mobile-first');
    }
    if (!hasContactForm) {
      issues.push('Aucun formulaire de prise de contact détecté');
      recommendations.push('Ajouter un formulaire court de demande de devis');
    }
    if (!hasWhatsappLink) {
      issues.push('Aucun lien direct WhatsApp détecté');
      recommendations.push('Intégrer un bouton WhatsApp Business (wa.me/+212...)');
    }

    return {
      sourceMode,
      performanceMobile,
      performanceDesktop,
      seoScore,
      hasHttps,
      isMobileFriendly,
      hasContactForm,
      hasWhatsappLink,
      titleTag,
      metaDescription,
      sanitizedExcerpt: sanitizeUntrustedWebText(html, 2500),
      issues,
      recommendations: recommendations.length ? recommendations : ['Maintenir les performances et le maillage local'],
      uncertainties,
    };
  } catch {
    uncertainties.push(`Impossible de joindre ${url} dans le délai imparti.`);
    return {
      sourceMode: 'mock',
      performanceMobile,
      performanceDesktop,
      seoScore,
      hasHttps,
      isMobileFriendly: null,
      hasContactForm: null,
      hasWhatsappLink: null,
      titleTag: null,
      metaDescription: null,
      sanitizedExcerpt: null,
      issues: [...issues, 'Délai de connexion dépassé lors de l’audit'],
      recommendations: [...recommendations, 'Vérifier la rapidité d’hébergement et le DNS'],
      uncertainties,
    };
  }
}
