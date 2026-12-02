# Maroc Lead & Local SEO AI

Plateforme multi-agents B2B de prospection locale, d'audit web et de SEO local pour le marché marocain (français / arabe / darija), conforme à la **Loi 09-08 (CNDP)** et aux principes **SEO White-Hat** (validation humaine obligatoire avant toute action externe).

## Fonctionnalités clés

- **Carte interactive & Places API (New)** : recherche d'entreprises marocaines publiques via `Places API (New)` et affichage sur carte Google Maps (`@vis.gl/react-google-maps`, `AdvancedMarker`).
- **Orchestrateur multi-agents (10 agents)** : collecte, vérification, audit technique respectueux de `robots.txt`, scoring déterministe sur 100 points, rédaction FR/AR/Darija, SEO local et contrôle qualité Loi 09-08.
- **Validation humaine & liste de suppression** : centre d'approbation obligatoire, copie/ouverture manuelle uniquement (`mailto:` / `wa.me`), export CSV filtré et suivi des demandes « Ne plus contacter ».

## Installation locale (depuis GitHub)

```bash
git clone <url-du-depot>
cd <dossier-du-depot>
npm install
cp .env.example .env
npm run dev
```

L'application démarre sur `http://localhost:3000` avec base SQLite locale dans `data/maroc_lead_seo.db` (pré-remplie avec les villes marocaines et les secteurs dont **Assurance & Courtage**, prête à collecter uniquement des prospects réels).

## Déploiement sur Vercel (via GitHub)

Ce dépôt est configuré pour fonctionner immédiatement sur **Vercel** grâce à :
- `vercel.json` : build Vite vers `dist/`, réécriture SPA et routage `/api/*` vers la fonction Serverless `api/index.ts`.
- `api/index.ts` : point d'entrée Express Serverless partageant exactement les mêmes routes et agents que le serveur local `server.ts`.
- `db/index.ts` : bascule automatique vers `/tmp/maroc-lead-seo-data` en environnement Serverless (`VERCEL=1`), avec création des 14 tables et initialisation des référentiels marocains au démarrage à froid.
- `server/orchestrator/orchestrator.ts` : exécution synchrone attendue dans `POST /api/jobs` en mode Serverless afin qu'aucun job multi-agents ne soit interrompu à la fin de la requête HTTP.

### Variables d'environnement à configurer sur Vercel

Dans **Vercel Project Settings → Environment Variables** :

- `GEMINI_API_KEY` *(recommandé)* : active l'orchestration Gemini (`@google/genai`). Sans clé, l'application bascule proprement en mode `MOCK`.
- `VITE_GOOGLE_MAPS_API_KEY` *(recommandé)* : clé publique pour la carte interactive Google Maps (pensez à autoriser votre domaine `*.vercel.app` dans les restrictions HTTP de la clé Google Cloud).
- `GOOGLE_MAPS_API_KEY` *(optionnel si `VITE_GOOGLE_MAPS_API_KEY` est définie)* : clé utilisée côté serveur pour `Places API (New)`.
- `AGENCY_NAME` *(optionnel)* : nom de l'agence affiché dans l'interface et les mentions Loi 09-08.
- `PAGESPEED_API_KEY` *(optionnel)* : audits Core Web Vitals via PageSpeed Insights.
- `ORCHESTRATOR_MODEL`, `WORKER_MODEL`, `CHEAP_MODEL` *(optionnels)* : modèles Gemini (par défaut `gemini-4-hydrogen` / `gemini-3.1-flash-lite`).

> **Note sur la persistance Vercel** : en hébergement Serverless Vercel standard, la base SQLite stockée dans `/tmp` est conservée entre requêtes chaudes mais réinitialisée lors d'un redéploiement ou d'un démarrage à froid.

## Scripts disponibles

- `npm run dev` : serveur Express + Vite en développement (port 3000)
- `npm run build` : build production du frontend (`dist/`)
- `npm start` : serveur Node/Express servant `dist/` + `/api`
- `npm run lint` : vérification TypeScript (`tsc --noEmit`)
- `npm test` : suite de tests unitaires Vitest
