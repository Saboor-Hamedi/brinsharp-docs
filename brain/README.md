# Brinsharp Documentation Portal

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](../LICENSE)
[![Repository](https://img.shields.io/badge/GitHub-Saboor--Hamedi%2Flumina-181717?logo=github)](https://github.com/Saboor-Hamedi/lumina)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=000)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=fff)](https://www.typescriptlang.org)
[![Firebase](https://img.shields.io/badge/Firebase-Auth%20%26%20Firestore-FFCA28?logo=firebase&logoColor=000)](https://firebase.google.com)

Official web documentation portal (`https://brinsharp.com`), keyboard shortcut reference, interactive interface preview, and admin CMS for **Brinsharp** (upstream desktop source: [`Saboor-Hamedi/lumina.git`](https://github.com/Saboor-Hamedi/lumina.git)) — a local-first desktop thinking environment uniting plain-text Markdown notes, spatial `.canvas` whiteboards, an integrated ConPTY/PTY terminal, and optional offline AI workflows.

> **Zero hardcoded docs:** All documentation guides and categories are fetched live from [`brain/`](https://github.com/Saboor-Hamedi/lumina/tree/master/brain) in `Saboor-Hamedi/lumina.git` and stored directly in Cloud Firestore.

---

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Quick Start](#quick-start)
- [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [Syncing Docs from GitHub `brain/`](#syncing-docs-from-github-brain)
- [Security & Access Control](#security--access-control)
- [Project Structure](#project-structure)
- [SEO & PWA](#seo--pwa)
- [Related Documentation](#related-documentation)
- [License](#license)

---

## Features

- **Database-Driven Documentation Reader** — Reads published Markdown guides and categories exclusively from Cloud Firestore, with fast local TTL caching, instant trigram search (`Ctrl+K` / `⌘K`), table of contents scroll spy, reading progress indicator, bookmarks, and per-user helpfulness voting.
- **Live GitHub `brain/` Sync** — One-click **Sync GitHub** action in the Admin Console fetches all live Markdown files directly from `https://github.com/Saboor-Hamedi/lumina/tree/master/brain`, parses frontmatter/titles/excerpts, rewrites relative `.md` links into portal routes (`/docs/<slug>`), upserts into Firestore, and automatically deletes stale docs and unused categories.
- **Interactive Brinsharp Preview** — Explore studio themes (14 dark + 4 light), bundled wallpapers/backdrops, note covers, local graph, and 28-locale RTL switching directly in the browser.
- **Keyboard Shortcuts & CLI Reference** — Platform-aware Windows/Linux and macOS shortcut tables with filtering and one-click copy for npm scripts.
- **Role-Based Admin Console** — Fully responsive mobile-first dashboard for managing posts (create, edit, duplicate, archive, publish), Markdown revision history, user roles, immutable activity logs, site settings, and multi-format exports (ZIP, JSON, Markdown, HTML, CSV, Print/PDF).
- **Minimal Google Sign-In** — Clean, friction-free Google authentication with session reuse and explicit account switching.
- **SEO & Progressive Web App** — Dynamic `/robots.txt`, live Firestore-backed `/sitemap.xml`, route-level meta tags, OpenGraph/Twitter cards, JSON-LD structured data, and offline-ready Web App Manifest.

---

## Architecture

```text
GitHub: Saboor-Hamedi/lumina.git (master/brain/**/*.md)
                        │
          Admin: "Sync GitHub" (client-side)
                        ▼
        Cloud Firestore (docCategories, docPosts,
        revisions, docFeedback, siteConfig, auditEvents)
              │                         │
   Firebase Web SDK (client)    Public REST API (server.ts)
              ▼                         ▼
    React 19 SPA (Vite 8)      Dynamic /sitemap.xml & SSR SEO
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| UI & Styling | React 19, TypeScript, Tailwind CSS v4, Lucide Icons |
| Bundler & Dev Server | Vite 8, Express 4 (`server.ts`), `tsx` |
| Auth & Database | Firebase Authentication (Google Sign-In), Cloud Firestore |
| Exports & Offline | JSZip, `vite-plugin-pwa`, Web App Manifest |
| Quality & Security | TypeScript (`tsc --noEmit`), ESLint, `@firebase/eslint-plugin-security-rules` |

---

## Quick Start

### 1. Clone the repository

```bash
git clone https://github.com/Saboor-Hamedi/lumina.git
cd lumina
```

*(If running this documentation portal as a standalone workspace, run the commands below in the portal root directory.)*

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy `.env.example` to `.env` and fill in optional values:

```bash
cp .env.example .env
```

### 4. Start the development server

```bash
npm run dev
```

The server listens on `http://localhost:3000`.

### 5. Build and run in production

```bash
npm run build
npm start
```

---

## Environment Variables

Defined in [`.env.example`](../.env.example):

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `APP_URL` | No | Request origin | Canonical hosted URL used for `/robots.txt`, `/sitemap.xml`, and SEO tags. |
| `PORT` | No | `3000` | Port for the Express server. |
| `VITE_RECAPTCHA_SITE_KEY` | No | Empty | Optional reCAPTCHA v3 site key to enable Firebase App Check. |

> Never commit API keys, secrets, or service account credentials to the repository.

---

## Available Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Express + Vite dev server via `tsx server.ts` on port `3000` |
| `npm run build` | Build the production React bundle into `dist/` |
| `npm start` | Start the production Node.js server (`node server.ts`) |
| `npm run preview` | Preview the built bundle locally with Vite |
| `npm run lint` | Run TypeScript typechecking (`tsc --noEmit`) |
| `npm run clean` | Remove `dist/` and compiled `server.js` artifacts |

---

## Syncing Docs from GitHub `brain/`

1. Sign in with Google using the authorized admin account (configured in `firestore.rules` or listed under `/admins/{uid}`).
2. Open the **Admin Console**.
3. Click **Sync GitHub** in the top bar (or **Export & Backup → Sync & Clean Database**).
4. The portal will:
   - Fetch the recursive tree for `brain/**/*.md` from `https://api.github.com/repos/Saboor-Hamedi/lumina/git/trees/master?recursive=1`
   - Download files politely in small batches with in-memory caching and retry backoff
   - Upsert categories, `siteConfig/main`, and all Markdown guides into Firestore
   - Delete stale posts (plus their revisions/feedback) and unused categories no longer present in `brain/`

---

## Security & Access Control

Security rules live in [`firestore.rules`](../firestore.rules) and mirror the schema in [`firebase-blueprint.json`](../firebase-blueprint.json). See [`security_spec.md`](./security_spec.md) for the full threat model.

- **Public reads:** Only `published` documents in `/docPosts`, plus `/docCategories`, `/docFeedback`, and `/siteConfig`.
- **PII isolation:** `/users/{uid}` is readable only by the verified owner or an admin.
- **Role enforcement:** Only verified admins (the configured admin account with `email_verified == true` or a `/admins/{uid}` marker) can create, edit, sync, or delete docs, categories, site config, and audit events.
- **Atomic feedback voting:** One vote per verified user per published guide, enforced via Firestore rules.
- **Safe rendering:** URLs are sanitized before rendering, and server headers include `nosniff`, `Referrer-Policy`, `Permissions-Policy`, and production HSTS.

---

## Project Structure

```text
.
├── public/                 # Favicons, PWA icons, manifest, og-image, robots.txt
├── src/
│   ├── components/         # Views (Home, Docs, Shortcuts, Auth, Dashboard, Admin)
│   │   └── admin/          # Admin tabs (Posts, Users, Audit, Settings)
│   ├── data/               # UI metadata, themes, wallpapers, preview data, shortcuts
│   ├── hooks/              # SEO, copy feedback, focus management hooks
│   ├── lib/                # Firebase SDK, GitHub brain/ sync, search, exporters, router
│   ├── types/              # Shared TypeScript interfaces
│   ├── App.tsx             # Application shell and client routing
│   └── index.css           # Tailwind CSS v4 entry and design tokens
├── server.ts               # Express server, dynamic SEO injection, /robots.txt, /sitemap.xml
├── firestore.rules         # Production Cloud Firestore security rules
├── firebase-blueprint.json # Firestore entity and validation schema
├── security_spec.md        # Security invariants and negative test cases
├── ABOUT.md                # Mission, design principles, and maintainer details
├── CONTRIBUTING.md         # Contribution workflow, standards, and PR guide
├── TAGS.md                 # GitHub topics, About copy, and release tag conventions
├── CODE_OF_CONDUCT.md      # Community standards
└── LICENSE                 # MIT License
```

---

## SEO & PWA

- **Dynamic `/robots.txt`** allows crawling of `/`, `/docs`, `/docs/*`, and `/shortcuts` while disallowing `/admin`, `/dashboard`, `/auth`, `/login`, and `/api/`.
- **Live `/sitemap.xml`** queries published docs directly from Firestore via the public REST API (`POST :runQuery`, cached for 5 minutes).
- **Structured Data (JSON-LD)** emits `@graph` metadata (`Person`, `WebSite`, `SoftwareApplication`, `FAQPage`) on `/` and route-level `TechArticle` / `CollectionPage` + `BreadcrumbList` schemas on inner routes.
- **Installable PWA** with bundled icons and `public/manifest.webmanifest`.

---

## Related Documentation

- [About Brinsharp Documentation](./ABOUT.md)
- [Contributing Guide](./CONTRIBUTING.md)
- [Repository Tags, Topics & About Metadata](./TAGS.md)
- [Security Specification](./security_spec.md)
- [Code of Conduct](./CODE_OF_CONDUCT.md)
- [Upstream Desktop Repository (`lumina.git`)](https://github.com/Saboor-Hamedi/lumina.git)

---

## License

Released under the [MIT License](../LICENSE) © 2026 Saboor Hamedi.
