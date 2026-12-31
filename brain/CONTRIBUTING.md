# Contributing to Brinsharp Documentation

Thank you for helping improve the Brinsharp documentation portal (`https://brinsharp.com`, upstream **[Saboor-Hamedi/lumina.git](https://github.com/Saboor-Hamedi/lumina.git)**)! Every fix, clearer guide, accessibility improvement, and security check helps users get more out of Brinsharp.

By participating in this project, you agree to abide by our [Code of Conduct](./CODE_OF_CONDUCT.md).

---

## Ways to Contribute

- **Improve Documentation Guides** — Upstream guides live in [`brain/`](https://github.com/Saboor-Hamedi/lumina/tree/master/brain) inside `lumina.git`. Submit Markdown improvements there so they flow cleanly into Firestore via **Sync GitHub**.
- **Fix Bugs or UI Issues** — Improve mobile responsiveness, RTL support, accessibility, search relevance, or export pipelines.
- **Enhance Security & Performance** — Tighten Firestore security rules, keep read/write usage quota-efficient, and reduce bundle size.
- **Report Bugs or Suggest Features** — Open an issue on [GitHub Issues](https://github.com/Saboor-Hamedi/lumina/issues) with clear reproduction steps.

---

## Prerequisites

- **Node.js** 20+ and **npm**
- **Git**
- A modern Chromium, Firefox, or Safari browser
- *(Optional)* A Firebase project with Google Sign-In and Cloud Firestore enabled if testing admin/database writes

---

## Local Setup

1. **Fork and clone** [`https://github.com/Saboor-Hamedi/lumina.git`](https://github.com/Saboor-Hamedi/lumina.git):

   ```bash
   git clone https://github.com/<your-username>/lumina.git
   cd lumina
   git remote add upstream https://github.com/Saboor-Hamedi/lumina.git
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Configure environment variables:**

   ```bash
   cp .env.example .env
   ```

4. **Start the dev server:**

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000`.

---

## Branching & Commit Conventions

Create a focused branch from `master`:

| Branch Prefix | Use Case |
| --- | --- |
| `feat/<short-name>` | New feature or capability |
| `fix/<short-name>` | Bug fix or visual regression fix |
| `docs/<short-name>` | Documentation or guide updates |
| `perf/<short-name>` | Bundle, query, or rendering optimization |
| `chore/<short-name>` | Tooling, deps, or maintenance |

Use **Conventional Commits** for commit messages:

```text
feat(sync): retry GitHub brain/ fetches on 429 responses
fix(seo): query docCategories via Firestore runQuery endpoint
docs(readme): document environment variables and scripts
```

Keep commits small, atomic, and free of unrelated formatting changes.

---

## Engineering Standards

1. **No hardcoded documentation content** — All guides and categories belong in Firestore (synced from `brain/` in `lumina.git`). Do not add static fallback article arrays back into source code.
2. **TypeScript strictness** — Write typed TypeScript with top-level imports and standard enums only.
3. **Tailwind CSS v4** — Style components using Tailwind utility classes and existing CSS design tokens in `src/index.css`. Avoid inline styles and extra CSS files.
4. **Responsive & accessible UI** — Test changes at phone (`375px`), tablet, and desktop widths. Preserve keyboard navigation, focus rings, semantic headings, and RTL compatibility.
5. **Security & Firebase rules**
   - Never hardcode secrets, tokens, or private keys.
   - Keep `firebase-blueprint.json`, `firestore.rules`, and client validation bounds in sync.
   - Always sanitize user-supplied URLs and avoid raw HTML injection.
   - Re-run ESLint on `firestore.rules` after any rules edit:
     ```bash
     npx eslint firestore.rules
     ```
6. **Quota efficiency** — Bound Firestore queries with `limit(...)`, reuse cache TTL helpers where appropriate, and avoid polling loops or duplicate writes.
7. **Keep modules focused** — Prefer small, cohesive components and helpers. Avoid bloating monolithic files.

---

## Pull Request Checklist

Before opening a pull request against [`Saboor-Hamedi/lumina.git`](https://github.com/Saboor-Hamedi/lumina.git):

- [ ] `npm run lint` (`tsc --noEmit`) passes with zero errors.
- [ ] `npm run build` succeeds cleanly.
- [ ] If you modified `firestore.rules`, `npx eslint firestore.rules` passes and `firebase-blueprint.json` + `security_spec.md` are updated.
- [ ] No hardcoded docs, debug logs, secrets, or unused files are included.
- [ ] UI changes were checked on both mobile and desktop viewports, in light and dark themes.
- [ ] PR description explains **what** changed, **why**, and includes screenshots for visual updates.

---

## Reporting Bugs

Please include:
- A clear title and concise summary
- Steps to reproduce
- Expected vs. actual behavior
- Browser, OS, and viewport size (desktop or mobile)
- Any relevant console or network error message (with sensitive info redacted)

---

## Reporting Security Vulnerabilities

Do **not** open a public issue for security vulnerabilities. Report them privately via GitHub Security Advisories on [`Saboor-Hamedi/lumina`](https://github.com/Saboor-Hamedi/lumina/security) or contact the repository maintainer directly.

Please include affected file paths, steps to reproduce, and potential impact. We will acknowledge reports promptly and coordinate a fix before public disclosure.

---

## Maintainer Sync Workflow

After documentation PRs are merged into `master/brain/` in `lumina.git`:

1. Sign in to the portal as an authorized administrator.
2. Open the **Admin Console**.
3. Click **Sync GitHub** to write updated guides into Firestore and remove stale entries.
4. Confirm `/sitemap.xml` reflects the updated published routes.
