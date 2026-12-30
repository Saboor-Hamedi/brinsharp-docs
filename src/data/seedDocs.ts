import { DocPost } from '../types/docs';
import { LUMINA_LANGUAGE_POSTS } from './seedLanguageDocs';

export {
  DEFAULT_CATEGORIES,
  DEFAULT_SITE_CONFIG,
  LUMINA_SHORTCUTS,
  REPO_TREE_NODES,
} from './seedMeta';

const CORE_POSTS: DocPost[] = [
  {
    id: 'post-intro',
    slug: 'introduction',
    title: 'Introduction to Lumina',
    excerpt:
      'What Lumina is, how its local-first architecture protects your work, and what ships inside the unified desktop workspace.',
    categoryId: 'getting-started',
    status: 'published',
    order: 1,
    featured: true,
    tags: ['overview', 'local-first', 'tauri'],
    author: 'Saboor Hamedi',
    createdAt: '2026-02-10T09:00:00.000Z',
    updatedAt: '2026-03-18T14:20:00.000Z',
    content: `# Introduction to Lumina

Lumina is an open-source, local-first desktop thinking environment and personal intelligence cockpit built for developers, researchers, and writers. Instead of splitting your work across a notes app, a whiteboard tool, a terminal window, and an AI chat tab, Lumina brings all four into one native desktop workspace backed by plain files on disk.

> **Note:** Lumina is distributed under the MIT License at [github.com/Saboor-Hamedi/lumina](https://github.com/Saboor-Hamedi/lumina). All notes and canvases remain plain-text files inside folders you own.

## Core Design Principles

Lumina follows four practical engineering goals:

1. **Zero Cloud Lock-In** — Every note is a standard \`.md\` file and every board is a plain-text \`.canvas\` file stored directly on your local filesystem. Sync vaults however you prefer using Git, iCloud, or Syncthing.
2. **Native Performance** — Heavy filesystem operations, fuzzy search, and graph indexing live inside a multithreaded Rust crate (\`crates/lumina_core\`) linked directly into the Tauri 2.0 backend.
3. **Calm, Focused Interface** — Multi-pane Islands or Classic splits, 18 studio themes (14 dark and 4 light), 14 bundled wallpapers, 28 languages with RTL support, and a distraction-free Zen Mode keep the writing surface legible across long sessions.
4. **Optional Intelligence** — Run private local language models through Ollama or connect optional cloud providers such as Gemini when you want workspace-aware assistance.

## Technology Stack

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Desktop Shell | Tauri 2.0 & Rust | OS integration, native windows, secure IPC |
| Core Engine | \`crates/lumina_core\` (Rayon) | Parallel vault scanning, fuzzy search, graph builder |
| Frontend UI | React 19 & TypeScript | Islands layout, 18 themes, 28 locales, canvas & views |
| Text Editor | CodeMirror 6 | Fast Markdown authoring, splits, syntax highlighting |
| Terminal | \`portable-pty\` (ConPTY / PTY) | Native embedded shell sessions |
| Tests | Vitest & Cargo Test | TypeScript, UI, and Rust unit verification |

## What You Can Build & Manage

- **Structured Knowledge Bases** — Link Markdown notes together, search in sub-millisecond time, and explore relationships through 2D and 3D force-directed graphs.
- **Spatial Architecture Diagrams** — Lay out concepts freely on an infinite \`.canvas\` board using custom shapes, magnetic connection ports, and orthogonal routing.
- **Executable Project Notes** — Keep an embedded terminal open right beneath your specs with \`Ctrl + J\` to run scripts, inspect Git diffs, or launch local tools.
- **Theme-Accurate Publications** — Export any note or collection to HTML, Markdown, Plain Text, print-ready PDF with table of contents, Word (\`.docx\`), or ZIP archives.`,
  },
  {
    id: 'post-installation',
    slug: 'installation-and-builds',
    title: 'Installation & Source Builds',
    excerpt:
      'Clone the repository, install dependencies, run the local development environment, and bundle native installers for Windows, macOS, and Linux.',
    categoryId: 'getting-started',
    status: 'published',
    order: 2,
    featured: true,
    tags: ['install', 'build', 'cli'],
    author: 'Saboor Hamedi',
    createdAt: '2026-02-12T10:30:00.000Z',
    updatedAt: '2026-03-19T11:15:00.000Z',
    content: `# Installation & Source Builds

You can either download pre-built binaries from GitHub Releases or compile Lumina directly from source using Node.js and the Rust toolchain.

## Pre-Built Desktop Releases

Official installers and source archives are published on the repository releases page. Every release includes a \`SHA256SUMS.txt\` manifest so you can verify archive integrity before launching.

## Building from Source

### 1. Clone and Install Dependencies

\`\`\`bash
git clone https://github.com/Saboor-Hamedi/lumina.git
cd lumina
npm install
\`\`\`

### 2. Start the Development Server

\`\`\`bash
npm run dev
\`\`\`

This boots the React 19 renderer with live reload connected to your local development configuration.

### 3. Production Platform Installers

Lumina uses Tauri 2.0 bundling scripts to compile the Rust backend and package native desktop installers:

| Command | Target Platform | Output Artifacts |
| --- | --- | --- |
| \`npm run build:win\` | Windows | \`.exe\` / \`.msi\` installer |
| \`npm run build:mac\` | macOS | Universal \`.dmg\` bundle |
| \`npm run build:linux\` | Linux | \`.AppImage\` / \`.deb\` package |

## Verification & Quality Checks

Before opening a pull request or tagging a release, run the full verification suite:

\`\`\`bash
npm run test:all
\`\`\`

You can also invoke each check independently during active development:

\`\`\`bash
# TypeScript static type verification
npm run typecheck

# Vitest unit and integration suite
npm run test:run

# Native Rust core unit tests
npm run test:rust
\`\`\`

> **Tip:** Keeping \`npm run typecheck\` and \`npm run test:rust\` green catches IPC contract mismatches between the React renderer and \`src-tauri\` early.`,
  },
  {
    id: 'post-architecture',
    slug: 'system-architecture',
    title: 'System Architecture',
    excerpt:
      'Explore how crates/lumina_core, src-tauri, src/renderer, and brain/ divide responsibilities for zero-overhead native speed.',
    categoryId: 'architecture',
    status: 'published',
    order: 3,
    featured: true,
    tags: ['rust', 'tauri', 'architecture'],
    author: 'Saboor Hamedi',
    createdAt: '2026-02-14T08:45:00.000Z',
    updatedAt: '2026-03-20T09:50:00.000Z',
    content: `# System Architecture

Lumina separates high-throughput native computation from the declarative React interface. Instead of routing every file scan or search query through a heavy Node.js bridge, the Rust core compiles directly into the desktop binary.

## Repository Directory Layout

\`\`\`text
lumina/
├── crates/
│   └── lumina_core/          # Native Rust engine (Rayon scanner, fuzzy search, graph)
├── src-tauri/                # Tauri 2.0 backend & OS integration layer
│   ├── tauri.conf.json       # Window specs, security policy, and bundle config
│   ├── Cargo.toml            # Rust workspace and crate dependencies
│   └── src/                  # IPC command handlers and PTY/ConPTY manager
├── src/
│   └── renderer/
│       └── src/
│           ├── ui/           # DRY design system primitives
│           ├── features/     # backdrop, theme, Editor/meta, i18n
│           └── assets/       # 14 bundled studio wallpapers & Islands CSS
├── brain/                    # Internal specifications and design guides
│   ├── purpose.md            # Architectural overview, state flow, layout system
│   ├── lumina.md             # Theme engine and UX principles
│   └── shortcuts.md          # Complete keyboard shortcut mapping
└── package.json              # Frontend dependencies and build scripts
\`\`\`

## Direct Rust Linking

\`crates/lumina_core\` has zero UI framework coupling. Linking it straight into \`src-tauri\` gives the desktop app:

- **Multithreaded Vault Scanning** powered by Rayon work-stealing thread pools.
- **Sub-Millisecond Fuzzy Search** across large local Markdown repositories.
- **Instant Graph Topology Construction** computing nodes, edges, and clusters before rendering.

## Asynchronous IPC & Binary Streaming

To keep the UI responsive at 60 fps during large operations, \`src-tauri\` enforces two runtime patterns:

1. **Non-Blocking Offload** — Expensive disk reads, fuzzy indexing, vault scans, and export pipelines run inside \`spawn_blocking\` worker threads rather than blocking the async runtime.
2. **Raw Binary Transfers** — Images, attachments, and ZIP export payloads stream over \`tauri::ipc::Response\` as raw binary buffers instead of expensive JSON byte-array serialization.

> **Note:** Check \`brain/purpose.md\` and \`brain/lumina.md\` inside the repository for design rationale covering layout splits and state flow.`,
  },
  {
    id: 'post-storage',
    slug: 'local-first-storage',
    title: 'Local-First Storage & Workspaces',
    excerpt:
      'How plain-text .md notes, .canvas boards, workspace profiles, and external sync tools work together cleanly.',
    categoryId: 'architecture',
    status: 'published',
    order: 4,
    featured: false,
    tags: ['markdown', 'storage', 'workspaces'],
    author: 'Saboor Hamedi',
    createdAt: '2026-02-18T12:00:00.000Z',
    updatedAt: '2026-03-14T16:40:00.000Z',
    content: `# Local-First Storage & Workspaces

Everything you create in Lumina belongs to your filesystem. There is no proprietary binary database wrapping your writing or forcing an account login.

## File Formats on Disk

| Extension | Format | Purpose |
| --- | --- | --- |
| \`.md\` | UTF-8 Markdown | Long-form notes, research logs, technical specs |
| \`.canvas\` | Plain-text JSON | Spatial whiteboard nodes, shapes, edges, and ports |
| Assets | Raw media files | Images and attachments streamed cleanly via IPC |

## Syncing Without Lock-In

Because vaults are ordinary directories, you can version and synchronize them using tools you already trust:

- **Git** — Track every change to notes and diagrams with full branch history and diffs.
- **Syncthing** — Keep devices synchronized peer-to-peer over encrypted local connections.
- **iCloud / Cloud Folders** — Point Lumina directly at any synced folder on disk.

## Per-Workspace Profiles

Each workspace remembers its own visual and tooling preferences so context switching feels intentional:

- Assigned studio theme, backdrop wallpaper, and accent palette
- Default AI Copilot provider profile
- Split-pane layout state and active files

Press <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>W</kbd> (or <kbd>Cmd</kbd> + <kbd>Option</kbd> + <kbd>W</kbd> on macOS) to open the Workspace Switcher and jump between projects instantly.`,
  },
  {
    id: 'post-editor',
    slug: 'markdown-editor-and-splits',
    title: 'CodeMirror 6 Editor & Split Panes',
    excerpt:
      'Author structured prose and code with CodeMirror 6, navigate via Spotlight Command Palette, and write undisturbed in Zen Mode.',
    categoryId: 'workspace',
    status: 'published',
    order: 5,
    featured: false,
    tags: ['editor', 'codemirror', 'productivity'],
    author: 'Saboor Hamedi',
    createdAt: '2026-02-21T15:10:00.000Z',
    updatedAt: '2026-03-16T10:05:00.000Z',
    content: `# CodeMirror 6 Editor & Split Panes

Lumina embeds **CodeMirror 6** inside its React 19 renderer to deliver responsive editing even on long technical documents.

## Multi-Pane Workflows

Work across related documents without switching tabs constantly:

- Keep a specification open alongside implementation notes.
- Compare drafts side by side or pair a note with a spatial \`.canvas\` board.
- Resize panes fluidly while preserving active cursor positions and undo histories.

## Global Spotlight & Command Palette

Press <kbd>Ctrl</kbd> + <kbd>Space</kbd> from anywhere in Lumina to trigger the unified Spotlight overlay. It queries the native Rust fuzzy index to jump directly to:

- Notes and canvas boards by title or content match
- Theme switches and workspace profiles
- Export actions and layout toggles

## Zen Mode

When it is time to draft without visual chrome, press <kbd>Ctrl</kbd> + <kbd>.</kbd> to toggle Zen Mode. Toolbars and secondary panels step aside while your active terminal sessions stay alive underneath so running builds or servers are never interrupted.`,
  },
  {
    id: 'post-canvas-graph',
    slug: 'spatial-canvas-and-graph',
    title: 'Spatial Canvas & Knowledge Graph',
    excerpt:
      'Combine freeform .canvas whiteboards with custom shapes, magnetic ports, and interactive 2D/3D force-directed knowledge graphs.',
    categoryId: 'workspace',
    status: 'published',
    order: 6,
    featured: true,
    tags: ['canvas', 'graph', 'visualization'],
    author: 'Saboor Hamedi',
    createdAt: '2026-02-24T13:25:00.000Z',
    updatedAt: '2026-03-21T08:30:00.000Z',
    content: `# Spatial Canvas & Knowledge Graph

Linear documents excel at prose, while spatial surfaces clarify system relationships. Lumina ships both an infinite 2D whiteboard and interactive 2D/3D knowledge graphs.

## Infinite 2D Whiteboard (\`.canvas\`)

Every canvas board is saved as plain text alongside your Markdown notes. Supported spatial features include:

- **Custom Shapes & Cards** — Combine text cards, grouped regions, and embedded note references.
- **Magnetic Ports** — Snap connectors cleanly to node boundaries as you rearrange diagrams.
- **Orthogonal Routing** — Route clean right-angled architecture arrows that remain legible at scale.

## 2D & 3D Knowledge Graph

Lumina builds graph topology directly in \`crates/lumina_core\` so large vaults open rapidly:

- **2D Force-Directed Canvas** — Fast interactive node-and-edge layout with cluster physics.
- **3D WebGL Graph View** — Inspect dense cross-referenced knowledge structures in spatial depth.
- **Persistent Node Positions** — Manual node arrangements stay anchored across sessions rather than scrambling on reload.

> **Tip:** Pair a \`.canvas\` system map in the left pane with the matching \`.md\` architectural decision record on the right to keep diagrams and prose synchronized.`,
  },
  {
    id: 'post-terminal',
    slug: 'integrated-terminal',
    title: 'Integrated Native Terminal',
    excerpt:
      'Execute shell scripts, inspect Git history, and run local CLI tools inside a real ConPTY / PTY session embedded in your workspace.',
    categoryId: 'workspace',
    status: 'published',
    order: 7,
    featured: false,
    tags: ['terminal', 'pty', 'cli'],
    author: 'Saboor Hamedi',
    createdAt: '2026-02-28T09:15:00.000Z',
    updatedAt: '2026-03-17T18:00:00.000Z',
    content: `# Integrated Native Terminal

Context switching breaks deep focus. Lumina embeds a real OS pseudoterminal powered by \`portable-pty\` directly in the Rust backend.

## Cross-Platform Engine

| Operating System | Backend API | Capabilities |
| --- | --- | --- |
| Windows | ConPTY | Full ANSI rendering, interactive shells, PowerShell/CMD/WSL |
| macOS & Linux | POSIX PTY | Native bash/zsh/fish shells, colors, TUIs, signal handling |

## Toggling & Session Persistence

Press <kbd>Ctrl</kbd> + <kbd>J</kbd> to slide the integrated terminal panel open or closed. Active shell sessions continue running in the background when hidden or when entering Zen Mode (<kbd>Ctrl</kbd> + <kbd>.</kbd>), so dev watchers and long-running builds never drop.

## Common Workflows

- Run \`git status\` and commit vault updates right next to your notes.
- Execute Python or Node scripts while documenting outputs.
- Trigger \`npm run test:all\` when editing code repositories inside Lumina.`,
  },
  {
    id: 'post-ai-copilot',
    slug: 'ai-copilot-and-providers',
    title: 'AI Copilot & Model Providers',
    excerpt:
      'Use Lumina offline with local Ollama models or connect optional cloud providers like Gemini with per-workspace AI profiles.',
    categoryId: 'ai-and-themes',
    status: 'published',
    order: 8,
    featured: false,
    tags: ['ai', 'ollama', 'gemini'],
    author: 'Saboor Hamedi',
    createdAt: '2026-03-03T11:45:00.000Z',
    updatedAt: '2026-03-22T12:10:00.000Z',
    content: `# AI Copilot & Model Providers

Lumina treats AI as an optional, workspace-scoped tool rather than a mandatory cloud dependency. You decide whether prompts stay strictly on your machine or route through a cloud API.

## Supported Provider Patterns

- **Ollama (Local & Offline)** — Run quantized open-weights models locally for complete privacy, offline flights, and zero API cost.
- **Gemini & Cloud Providers** — Optionally configure cloud inference when you need long-context synthesis or rapid summarization across large notes.

## Per-Workspace AI Profiles

Because different projects have different privacy constraints, Lumina stores AI provider choices per workspace:

1. Keep sensitive personal research locked to a local Ollama model.
2. Assign a high-context cloud model profile to public documentation or open-source engineering workspaces.
3. Switch seamlessly via the Workspace Switcher (<kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>W</kbd>).

> **Warning:** Keep API credentials in environment variables or local secure settings. Never commit secret keys into Git-synced \`.md\` vault folders.`,
  },
  {
    id: 'post-themes-exports',
    slug: 'themes-and-export-pipelines',
    title: 'Studio Themes & Export Pipelines',
    excerpt:
      'Switch across 18 curated studio themes with live previews and generate theme-accurate HTML, Markdown, PDF, DOCX, and ZIP outputs.',
    categoryId: 'ai-and-themes',
    status: 'published',
    order: 9,
    featured: false,
    tags: ['themes', 'export', 'pdf', 'docx'],
    author: 'Saboor Hamedi',
    createdAt: '2026-03-06T14:00:00.000Z',
    updatedAt: '2026-03-23T09:00:00.000Z',
    content: `# Studio Themes & Export Pipelines

Lumina balances daily visual comfort with clean, portable publication outputs.

## 18 Curated Studio Themes

Choose from **18 distinct themes**—**14 dark** (Paddy Emerald, Cozy Slate, Obsidian Velvet, Tokyo Night, GitHub Dimmed, Nord Frost, Catppuccin Mocha, Dracula, Gruvbox Dark, Solarized Dark, Everforest, Kanagawa Wave, Vesper, Rosé Pine) and **4 light** (Minimal Light, Porcelain, Parchment, Rosé Pine Dawn)—all live inside the interactive preview on the front page.

## Export Formats

Every export pipeline preserves structure, typography, and theme fidelity:

| Format | Extension | Highlights |
| --- | --- | --- |
| Self-Contained HTML | \`.html\` | Single-file output with embedded styles matching your active theme |
| Markdown | \`.md\` | Clean, portable CommonMark / GFM plain text |
| Plain Text | \`.txt\` | Stripped readable copy for simple archival |
| Print-Ready PDF | \`.pdf\` | Clean pagination with auto-generated Table of Contents |
| Microsoft Word | \`.docx\` | Ready for review workflows and stakeholders |
| Full Archive | \`.zip\` | Bundled multi-file export streamed cleanly from Rust |

In this documentation portal itself, visit **Admin → Export & Backup** to export your entire documentation dataset as JSON, combined Markdown, categorized ZIP archive, CSV inventory, self-contained HTML handbook, or print-ready PDF.`,
  },
  {
    id: 'post-shortcuts',
    slug: 'keyboard-shortcuts-reference',
    title: 'Keyboard Shortcuts Reference',
    excerpt:
      'Essential keybindings for navigation, Spotlight search, terminal control, Zen Mode, and workspace switching.',
    categoryId: 'reference',
    status: 'published',
    order: 13,
    featured: false,
    tags: ['shortcuts', 'keybindings', 'reference'],
    author: 'Saboor Hamedi',
    createdAt: '2026-03-09T10:00:00.000Z',
    updatedAt: '2026-03-24T15:30:00.000Z',
    content: `# Keyboard Shortcuts Reference

Core keyboard shortcuts keep your hands on the keyboard across editing, canvas navigation, and terminal work.

## Essential Global Shortcuts

| Shortcut (Windows / Linux) | Shortcut (macOS) | Action |
| --- | --- | --- |
| \`Ctrl + Space\` | \`⌘ + Space\` | Open Global Spotlight & Command Palette |
| \`Ctrl + J\` | \`⌘ + J\` | Toggle Integrated Terminal panel |
| \`Ctrl + .\` | \`⌘ + .\` | Toggle Zen Mode (terminal stays alive) |
| \`Ctrl + Alt + W\` | \`⌘ + ⌥ + W\` | Open Workspace Switcher |

For the complete source map maintained alongside the application, see \`brain/shortcuts.md\` in the GitHub repository.

## Docs Portal Shortcuts

When browsing this documentation portal:

- Press <kbd>Ctrl</kbd> + <kbd>K</kbd> (or <kbd>⌘</kbd> + <kbd>K</kbd>) to search all documentation posts and run quick commands.
- Press <kbd>Ctrl</kbd> + <kbd>S</kbd> (or <kbd>⌘</kbd> + <kbd>S</kbd>) inside the Admin Post Editor to save changes immediately.
- Press <kbd>Esc</kbd> to close active modals or confirmation dialogs.`,
  },
  {
    id: 'post-release-draft',
    slug: 'release-checksum-verification',
    title: 'Release Checksum Verification',
    excerpt:
      'Draft runbook for verifying GitHub Release installers against SHA256SUMS.txt on Windows, macOS, and Linux.',
    categoryId: 'reference',
    status: 'draft',
    order: 14,
    featured: false,
    tags: ['releases', 'security', 'checksums'],
    author: 'Saboor Hamedi',
    createdAt: '2026-03-25T16:00:00.000Z',
    updatedAt: '2026-03-26T08:15:00.000Z',
    content: `# Release Checksum Verification

Every official Lumina release published on GitHub includes a \`SHA256SUMS.txt\` manifest alongside platform binaries.

## Verifying on Linux or macOS

\`\`\`bash
# Download the installer and SHA256SUMS.txt into the same folder
sha256sum -c SHA256SUMS.txt --ignore-missing
\`\`\`

On macOS without GNU coreutils:

\`\`\`bash
shasum -a 256 Lumina_universal.dmg
\`\`\`

## Verifying on Windows (PowerShell)

\`\`\`powershell
Get-FileHash .\\Lumina_setup.exe -Algorithm SHA256
\`\`\`

Compare the printed hexadecimal hash with the corresponding entry in \`SHA256SUMS.txt\`.

- [x] Match full 64-character SHA-256 string
- [ ] Publish final release signing notes before marking this post published`,
  },
];

export const DEFAULT_POSTS: DocPost[] = [...CORE_POSTS, ...LUMINA_LANGUAGE_POSTS].sort(
  (a, b) => a.order - b.order
);
