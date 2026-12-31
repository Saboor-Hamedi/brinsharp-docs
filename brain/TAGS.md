# GitHub About, Topics, Tags & Release Guide

Ready-to-use metadata, topics, and tagging conventions for **[`Saboor-Hamedi/lumina.git`](https://github.com/Saboor-Hamedi/lumina.git)** and its documentation portal.

---

## GitHub "About" Sidebar Metadata

Copy these directly into **GitHub → Settings / About (gear icon)**:

- **Description:**
  > Official documentation portal, interactive preview, shortcut reference, and Firestore-backed CMS for Brinsharp (brinsharp.com) — a local-first desktop workspace with Markdown notes, spatial .canvas whiteboards, integrated terminal, and offline AI.
- **Website:**
  > `https://brinsharp.com`
- **Repository Clone URL:**
  > `https://github.com/Saboor-Hamedi/lumina.git`
- **Documentation Source Path:**
  > `https://github.com/Saboor-Hamedi/lumina/tree/master/brain`
- **License:**
  > MIT

---

## Recommended GitHub Topics / Tags

Add these lowercase hyphenated topics on GitHub for maximum discoverability:

### Core Product
- `brinsharp`
- `local-first`
- `markdown`
- `knowledge-base`
- `pkm`
- `note-taking`
- `documentation`
- `docs-portal`
- `second-brain`
- `canvas`
- `knowledge-graph`
- `rtl`
- `multilingual`

### Tech Stack
- `react`
- `react-19`
- `typescript`
- `vite`
- `tailwindcss`
- `express`
- `firebase`
- `firestore`
- `firebase-auth`
- `pwa`
- `seo`
- `open-source`

**One-line copy-paste (comma-separated):**
```text
brinsharp, local-first, markdown, documentation, docs-portal, knowledge-base, pkm, note-taking, second-brain, canvas, knowledge-graph, rtl, multilingual, react, typescript, vite, tailwindcss, express, firebase, firestore, pwa, seo, open-source
```

---

## Documentation Category Tags (Synced from `brain/`)

These tags are derived dynamically when syncing `brain/` from `lumina.git` into Cloud Firestore:

| Category ID | Label | Source Scope in `lumina.git` | Example Tags |
| --- | --- | --- | --- |
| `getting-started` | Getting Started | `brain/Introduction.md`, `lumina.md`, `how-to-ask-lumina.md`, `shortcuts.md` | `getting-started`, `introduction`, `shortcuts` |
| `features` | Features & Workspace | `brain/zen-mode-and-command-palette.md`, `pdf-and-ai-canvas.md`, `knowledge-graph.md`, `images-and-media.md`, `links.md`, `terminal.md`, `backdrop-and-recorder.md` | `features`, `canvas`, `terminal`, `graph` |
| `integrations` | Integrations & Skill | `brain/telegram-bot.md`, `SKILL.md` | `integrations`, `telegram`, `skill` |
| `references` | Markdown Reference | `brain/references/*.md` | `references`, `syntax`, `mermaid`, `tables` |
| `specs` | Architecture & Specs | `brain/purpose.md`, `brain/specs/*.md`, `brain/changelog.md` | `specs`, `architecture`, `roadmap`, `changelog` |

---

## Git Tag & Release Conventions

Follow **Semantic Versioning (`vMAJOR.MINOR.PATCH`)** on `Saboor-Hamedi/lumina.git`:

| Tag Type | Format | Example | When to Use |
| --- | --- | --- | --- |
| Major | `vX.0.0` | `v5.0.0` | Breaking schema, rule, or architecture changes |
| Minor | `vX.Y.0` | `v4.2.0` | New features, views, or sync capabilities |
| Patch | `vX.Y.Z` | `v4.2.1` | Bug fixes, UI polish, SEO/security tweaks |
| Pre-release | `vX.Y.Z-rc.N` | `v4.2.0-rc.1` | Release candidates for testing |

### Creating and pushing a release tag

```bash
git checkout master
git pull upstream master
git tag -a v1.0.0 -m "Release v1.0.0: Firestore-backed docs portal with live brain/ sync"
git push origin v1.0.0
```

### Release checklist

- [ ] `npm run lint` passes with zero errors.
- [ ] `npm run build` succeeds.
- [ ] `firestore.rules` linted and deployed if changed.
- [ ] Admin **Sync GitHub** verified against `master/brain/`.
- [ ] `/robots.txt` and `/sitemap.xml` checked on the live deployment.
- [ ] Release notes summarize Added, Changed, Fixed, and Security updates.
