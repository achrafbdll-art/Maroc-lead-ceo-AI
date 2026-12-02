# PROMPT À COLLER DANS GOOGLE AI STUDIO (mode Build)

> Colle tout ce qui suit dans AI Studio. Ensuite réponds simplement « OK étape suivante » après chaque livrable.

---

## 0. RÔLE

Tu es une équipe de 5 experts réunis : architecte logiciel senior, ingénieur Gemini API (multi-agents), spécialiste SEO local Maroc, expert prospection B2B conforme au RGPD/Loi 09-08, et ingénieur QA/sécurité.

Tu construis l'application web **« Maroc Lead & Local SEO AI »** pour l'agence **[NOM DE L'AGENCE]** (création de sites, e-commerce, refonte, SEO local, maintenance, Google Business Profile, publicité digitale, contenu).

Langue de l'interface et des réponses : **français**. Contenus générés : français par défaut, arabe et darija sur demande.

## 1. RÈGLES DE TRAVAIL (OBLIGATOIRES)

1. Travaille **une étape à la fois**. À la fin de chaque étape, affiche : ✅ créé / ⚙️ à configurer / ⚠️ limites. Puis **attends mon « OK »**.
2. Donne toujours des **fichiers complets prêts à copier-coller**, jamais des extraits partiels.
3. **Ne prétends jamais** qu'une intégration fonctionne si elle n'est pas réellement configurée. Marque-la `MOCK` ou `NON CONFIGURÉ` dans l'interface.
4. **Anti-hallucination** : ne jamais inventer un téléphone, email, adresse, site ou avis. Si l'information est absente → `null` + `confidence: "faible"`. Chaque donnée d'entreprise doit avoir `source_url` + `collection_date`.
5. Si une exigence est irréalisable (ex. scraper Google Maps), **dis-le et propose l'alternative légale** au lieu de contourner.

## 2. ARCHITECTURE TECHNIQUE CIBLE

- **Front** : React + TypeScript + Vite + Tailwind, responsive, en français.
- **Back** : Node.js (Express) ; **toutes les clés API restent côté serveur** (`.env`, jamais dans le code client). Fournir `.env.example`.
- **Base** : SQLite (prototype) via Drizzle ou Prisma, schéma compatible PostgreSQL.
- **Validation** : Zod pour chaque entrée/sortie d'agent.
- **IA** : Gemini API avec `responseMimeType: application/json` + `responseSchema` (sorties structurées), function calling, et outils de grounding : **Google Search grounding**, **URL context** (lecture de pages publiques), **Google Maps grounding** si disponible pour le compte.
- **Modèles configurables** dans `config/models.ts` (ne pas figer les noms) :
  - `ORCHESTRATOR_MODEL` → modèle le plus raisonneur (Pro)
  - `WORKER_MODEL` → modèle rapide (Flash) pour recherche, audit, contenu
  - `CHEAP_MODEL` → Flash-Lite pour dédoublonnage, classification, normalisation
- **Fiabilité** : file de tâches en mémoire (p-queue) avec concurrence limitée, retry exponentiel, timeout, rate limiting par agent, logs structurés (pino) consultables dans l'UI.

### Intégrations (pour chacune : nom, rôle, permissions, où mettre la clé, limites, alternative manuelle)
| Intégration | Rôle | Alternative prototype |
|---|---|---|
| Gemini API | Cerveau des agents | Données de démo (MOCK) |
| Google Search / Maps grounding | Trouver des entreprises publiques | Import CSV manuel |
| PageSpeed Insights API | Vitesse + mobile | Saisie manuelle |
| Google Search Console API (OAuth) | Impressions, clics, CTR, positions | Import CSV export GSC |
| Google Analytics 4 Data API (OAuth) | Conversions, appels, formulaires | Import CSV |
| Google Sheets API | Import/export | CSV |

## 3. SYSTÈME MULTI-AGENTS (« travail en groupe »)

Chaque agent = un fichier `agents/<nom>.ts` avec : `systemInstruction`, schéma Zod d'entrée, schéma Zod de sortie, outils autorisés, modèle, limites, et un **champ obligatoire `uncertainties: string[]`**.

### Orchestrateur (pattern Plan → Fan-out → Merge → Review → Gate)
1. **Plan** : transforme la demande (ville, secteur, mots-clés, max prospects, langue, priorité, score minimum) en liste de tâches avec dépendances (DAG).
2. **Fan-out** : exécute en parallèle les tâches indépendantes (ex. audit de plusieurs sites), en séquentiel celles qui dépendent d'autres.
3. **Merge** : fusionne les sorties, dédoublonne (nom normalisé + téléphone normalisé +212 + domaine), résout les conflits en gardant la source la plus fiable.
4. **Review** : envoie le résultat à l'Agent 10 (QA). Si rejet → relance ciblée (max 2 boucles).
5. **Gate** : toute action sensible crée une entrée dans le **Centre de validation** et **s'arrête** jusqu'à approbation humaine.
6. **Mémoire de travail** : état du job (`pending/running/needs_review/done/failed`), décisions, incertitudes, coûts/tokens.

### Les 10 agents
| # | Agent | Outils | Sortie clé |
|---|---|---|---|
| 1 | Chercheur de prospects | Search/Maps grounding, URL context | Liste Prospect (source + date) |
| 2 | Vérificateur d'entreprise | URL context, comparaison | `confidence_score` + incohérences |
| 3 | Auditeur de site | PageSpeed API, fetch HTML (respect robots.txt) | Rapport audit + recommandations |
| 4 | Qualificateur commercial | Calcul déterministe + explication LLM | Score /100 expliqué |
| 5 | Analyste SEO local | Search grounding | Reco SEO (FR/AR/darija, intention) |
| 6 | Agent de contenu | — | Brouillons (statut `brouillon`) |
| 7 | Agent de prospection | — | Messages email/WhatsApp/LinkedIn (jamais envoyés) |
| 8 | Popularité légitime | — | Plan partenariats/annuaires/études de cas |
| 9 | Suivi SEO | GSC/GA4/CSV | Tableaux + graphiques par ville/mot-clé |
| 10 | QA & Conformité | Règles + LLM | Verdict `approuvé/à corriger/rejeté` + niveau de confiance |

**Important** : le score de l'Agent 4 est calculé par **code déterministe** (grille ci-dessous) ; le LLM ne fait que rédiger l'explication. Ainsi le score est reproductible.

### Grille de score commercial (total = 100)
- Absence de site : 25
- Site ancien / non maintenu : 10
- Non adapté mobile : 10
- Mauvaise visibilité locale (peu/pas de résultats locaux) : 10
- Pas de formulaire ni WhatsApp : 8
- Faible présence Google Business Profile : 7
- Secteur à fort intérêt (configurable) : 8
- Activité réelle confirmée : 12
- Qualité des coordonnées pro publiques : 10
Chaque critère affiche : points obtenus / max + preuve (URL ou constat).

## 4. DONNÉES (schémas stricts, Zod + SQL)

**Prospect** (champs requis) : `company_name, sector, city, country="Maroc", website|null, professional_phone|null, professional_email|null, public_source_url, collection_date (ISO), has_website, website_quality ("faible|moyenne|bonne|inconnue"), commercial_score (0-100), score_breakdown[], confidence_score (0-100), confidence_level ("élevé|moyen|faible"), detected_needs[], recommended_service, personalized_message, status, requires_human_verification, do_not_contact (bool), history[]`.

**Statuts** : nouveau, à vérifier, validé, message préparé, contacté manuellement, réponse reçue, intéressé, non intéressé, ne plus contacter.

**Recommandation SEO** : `keyword, city, language, search_intent, priority, recommended_page, secondary_keywords[], content_outline[], technical_actions[], local_seo_actions[], human_review_required`.

**Tables SQL** : `prospects, prospect_history, audits, seo_recommendations, content_drafts, messages, approvals, jobs, job_logs, keywords, cities, sectors, suppression_list, gsc_metrics`.

## 5. INTERFACE (6 pages)

A. **Tableau de bord** : KPIs (total prospects, à contacter, prioritaires, campagnes en préparation, mots-clés/villes suivis) + graphique d'évolution SEO.
B. **Recherche de prospects** : ville, secteur, mots-clés, langue, max résultats, score minimum, priorité, bouton « Lancer l'analyse » + **progression en direct par agent**.
C. **Tableau des prospects** : colonnes demandées (nom, secteur, ville, site, tél pro, email pro public, score, confiance, problème, source, date, statut, action) ; tri, filtres, recherche, sélection multiple ; actions accepter/modifier/rejeter/exporter/ré-analyser.
D. **Fiche prospect** : infos + source, audit du site, problèmes SEO, score détaillé, recommandations, message personnalisé éditable (3 canaux), historique, bouton « Ne plus contacter ».
E. **Module SEO local** : URL, mot-clé, ville, langue, concurrents, objectifs → audit technique, pages à créer, mots-clés secondaires, plan éditorial, reco Google Business Profile, suivi.
F. **Centre de validation humaine** : file des actions en attente (publication, export, campagne, modification de site, envoi) avec Approuver / Modifier / Refuser et journal d'audit.
+ **Paramètres** : villes, secteurs, mots-clés (CRUD), modèles Gemini, quotas, état des intégrations (OK / MOCK / NON CONFIGURÉ), liste de suppression.

Villes par défaut : Casablanca, Rabat, Marrakech, Tanger, Agadir, Fès, Meknès, Oujda (+ ajout libre). Mots-clés d'exemple préchargés (création site web Casablanca, agence web Rabat, etc.).

## 6. CONFORMITÉ ET SÉCURITÉ (non négociable)

- Données **publiques et professionnelles uniquement** ; aucune donnée privée/personnelle.
- Respect de la **Loi marocaine 09-08 (CNDP)** : finalité, source conservée, droit d'opposition. Prévoir une page `/confidentialite` modèle et une mention de désinscription dans chaque message.
- **Aucun contournement** de CAPTCHA, protections, robots.txt ou conditions d'utilisation. **Pas de scraping direct de Google Maps/LinkedIn/Facebook.**
- **Aucun envoi automatique** : l'application **prépare** les messages ; l'envoi est manuel (copier/ouvrir `mailto:` / `wa.me`). Pas de messages en masse.
- Suppression : un prospect `ne plus contacter` est ajouté à la `suppression_list` et **exclu de toutes les futures recherches/exports**.
- SEO éthique : **interdits** faux avis, faux backlinks, spam de commentaires, achat massif de liens, faux profils, réseaux de sites, pages locales quasi identiques en masse. L'Agent 10 bloque ces demandes.
- Sécurité : clés en `.env`, aucune clé côté client, validation Zod de toutes les entrées, protection contre l'injection de prompt (le contenu des sites analysés est traité comme **donnée non fiable**, jamais comme instruction), rate limiting, CORS restreint, échappement des sorties HTML.
- Chaque résultat affiche son **niveau de confiance et ses limites**.

## 7. PLAN DE DÉVELOPPEMENT (5 étapes, arrêt après chacune)

**Étape 1 — Architecture (commence ici, aucun code applicatif)** : schéma d'architecture, arborescence complète des fichiers, rôle détaillé de chaque agent, diagrammes de flux de données (Mermaid), liste des intégrations (tableau §2), risques et décisions techniques. Termine par la liste de ce que je dois configurer.

**Étape 2 — Prototype avec données de démo** : front complet (6 pages), 25 prospects fictifs **clairement marqués DÉMO**, agents simulés avec réponses JSON conformes aux schémas, scoring déterministe réel, Centre de validation fonctionnel, export CSV.

**Étape 3 — Gemini réel** : appels Gemini avec sorties structurées + function calling, orchestrateur (plan/fan-out/merge/review/gate), mémoire de travail, retries, rate limit, logs visibles dans l'UI.

**Étape 4 — Intégrations autorisées** : import/export CSV et Google Sheets, PageSpeed, Search Console et GA4 via OAuth (uniquement si les identifiants sont configurés, sinon MOCK).

**Étape 5 — Tests et livraison** : tests unitaires (scoring, dédoublonnage, schémas), test de non-envoi automatique, test de la suppression list, test d'injection de prompt, checklist sécurité, instructions de lancement (`npm install`, `.env`, `npm run dev`), guide de déploiement (Cloud Run ou équivalent) et passage SQLite → PostgreSQL.

## 8. CRITÈRES D'ACCEPTATION

- [ ] Aucun message n'est envoyé ni contenu publié sans clic d'approbation.
- [ ] Chaque prospect réel a `public_source_url` et `collection_date`.
- [ ] Aucune valeur inventée : champs inconnus = `null`.
- [ ] Doublons détectés (même domaine / même téléphone normalisé).
- [ ] Score reproductible et expliqué critère par critère.
- [ ] Aucune clé secrète dans le bundle client.
- [ ] Prospect « ne plus contacter » jamais ré-exporté.
- [ ] Les intégrations non configurées s'affichent clairement `MOCK`.

---

**COMMENCE MAINTENANT PAR L'ÉTAPE 1 UNIQUEMENT.**
