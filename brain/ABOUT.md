# About Brinsharp Documentation

## Mission

The **Brinsharp Documentation Portal** (`https://brinsharp.com`) is the web companion and living manual for **Brinsharp** (upstream desktop source: [`Saboor-Hamedi/lumina.git`](https://github.com/Saboor-Hamedi/lumina.git)) — a calm, local-first desktop thinking environment built around plain-text Markdown files, infinite `.canvas` whiteboards, an integrated native terminal, and optional offline AI workflows.

Our goal is to make every Brinsharp feature easy to discover, search, try in the browser, and keep permanently up to date with the source repository without duplicating content in code.

---

## Core Principles

1. **Single Source of Truth** — Documentation is authored once in Markdown inside [`brain/`](https://github.com/Saboor-Hamedi/lumina/tree/master/brain) in `Saboor-Hamedi/lumina.git`, synced live into Cloud Firestore, and served directly from the database. Zero articles are hardcoded in the web bundle.
2. **Fast & Calm Reading** — Instant client-side trigram search (`Ctrl+K` / `⌘K`), clean typography in light and dark modes, scroll-spy table of contents, reading progress bar, and distraction-free phone layouts.
3. **Interactive Discovery** — Readers can test Brinsharp's interface concepts—themes, wallpapers, note covers, local graph preview, and 28-locale RTL layouts—right on the landing page before downloading.
4. **Open & Portable** — Built with standard web technologies and equipped with full export tooling (ZIP, JSON, Markdown, self-contained HTML, CSV, and Print/PDF) so your documentation is never locked in.
5. **Secure by Default** — Role-based access control enforced by strict Cloud Firestore security rules, verified Google Sign-In, PII isolation, sanitized URLs, and immutable admin audit logs.

---

## How It Works

- **Public Readers** browse the landing page, live documentation reader (`/docs` and `/docs/<slug>`), and platform-aware keyboard shortcut reference (`/shortcuts`).
- **Signed-In Members** keep synced bookmarks across devices and submit one-time helpfulness feedback on published guides.
- **Administrators** manage posts, revision snapshots, categories, users/access, audit logs, site configuration, exports, and one-click **Sync GitHub** updates from `Saboor-Hamedi/lumina.git`.
- **Search Engines** receive clean `/robots.txt`, dynamic Firestore-backed `/sitemap.xml`, canonical URLs, OpenGraph/Twitter cards, and JSON-LD structured data.

---

## Repository Details

| Field | Value |
| --- | --- |
| Project Name | Brinsharp Documentation |
| Website | [`https://brinsharp.com`](https://brinsharp.com) |
| Upstream Repo | [`https://github.com/Saboor-Hamedi/lumina.git`](https://github.com/Saboor-Hamedi/lumina.git) |
| Documentation Source | [`brain/`](https://github.com/Saboor-Hamedi/lumina/tree/master/brain) on `master` branch |
| Creator & Maintainer | Saboor Hamedi |
| License | [MIT License](../LICENSE) |
| Primary Stack | React 19, TypeScript, Vite 8, Tailwind CSS v4, Express 4, Firebase Auth & Firestore |

---

## Links

- [README](./README.md)
- [Contributing Guide](./CONTRIBUTING.md)
- [Tags, Topics & GitHub About Metadata](./TAGS.md)
- [Security Specification](./security_spec.md)
- [Code of Conduct](./CODE_OF_CONDUCT.md)
- [GitHub Repository (`lumina.git`)](https://github.com/Saboor-Hamedi/lumina.git)
- [GitHub Issues](https://github.com/Saboor-Hamedi/lumina/issues)
- [Releases](https://github.com/Saboor-Hamedi/lumina/releases)
