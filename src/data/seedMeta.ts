import { DocCategory, ShortcutItem, SiteConfig } from '../types/docs';

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  siteName: 'Lumina',
  tagline:
    'A local-first desktop thinking environment uniting plain-text Markdown notes, spatial whiteboards, an integrated terminal, and offline-capable AI workflows.',
  repoUrl: 'https://github.com/Saboor-Hamedi/lumina',
  license: 'MIT',
  adminName: 'Saboor Hamedi',
  defaultExportTheme: 'light',
  adminLockEnabled: false,
  adminPasscodeHash: null,
};

export const DEFAULT_CATEGORIES: DocCategory[] = [
  {
    id: 'getting-started',
    name: 'Getting Started',
    description: 'Overview, local-first philosophy, installation, and source builds.',
    order: 1,
  },
  {
    id: 'architecture',
    name: 'Architecture',
    description: 'Native Rust core, Tauri 2.0 backend, binary IPC, and plain-text storage.',
    order: 2,
  },
  {
    id: 'workspace',
    name: 'Core Workspace',
    description: 'CodeMirror 6 editor, spatial infinite canvas, knowledge graph, and terminal.',
    order: 3,
  },
  {
    id: 'ai-and-themes',
    name: 'AI, Themes & Exports',
    description: 'Multi-model AI Copilot, 18 curated studio themes, wallpapers, and rich export pipelines.',
    order: 4,
  },
  {
    id: 'reference',
    name: 'Reference',
    description: 'Keyboard shortcuts, CLI scripts, release verification, and governance.',
    order: 5,
  },
];

export const LUMINA_SHORTCUTS: ShortcutItem[] = [
  {
    id: 'sc-spotlight',
    category: 'Global Navigation',
    action: 'Spotlight & Command Palette',
    description: 'Instant fuzzy note lookup, theme switch, and workspace command launcher.',
    winKeys: ['Ctrl', 'Space'],
    macKeys: ['⌘', 'Space'],
  },
  {
    id: 'sc-terminal',
    category: 'Workspace Panels',
    action: 'Toggle Integrated Terminal',
    description: 'Show or hide the native ConPTY / PTY shell without terminating active jobs.',
    winKeys: ['Ctrl', 'J'],
    macKeys: ['⌘', 'J'],
  },
  {
    id: 'sc-zen',
    category: 'Workspace Panels',
    action: 'Toggle Zen Mode',
    description: 'Hide toolbars and side chrome for uninterrupted drafting while keeping shells alive.',
    winKeys: ['Ctrl', '.'],
    macKeys: ['⌘', '.'],
  },
  {
    id: 'sc-workspace',
    category: 'Global Navigation',
    action: 'Workspace Switcher',
    description: 'Switch between workspaces with independent themes, accents, and AI profiles.',
    winKeys: ['Ctrl', 'Alt', 'W'],
    macKeys: ['⌘', '⌥', 'W'],
  },
  {
    id: 'sc-portal-search',
    category: 'Documentation Portal',
    action: 'Search Documentation',
    description: 'Open instant search across all Lumina docs posts, tags, and quick actions.',
    winKeys: ['Ctrl', 'K'],
    macKeys: ['⌘', 'K'],
  },
  {
    id: 'sc-portal-save',
    category: 'Documentation Portal',
    action: 'Save Post in Editor',
    description: 'Persist active edits in the single-admin Markdown editor immediately.',
    winKeys: ['Ctrl', 'S'],
    macKeys: ['⌘', 'S'],
  },
  {
    id: 'sc-portal-esc',
    category: 'Documentation Portal',
    action: 'Close Active Dialog',
    description: 'Dismiss search modal, confirmation prompt, or close unedited modals.',
    winKeys: ['Esc'],
    macKeys: ['Esc'],
  },
];

export const REPO_TREE_NODES = [
  {
    path: 'crates/lumina_core/',
    label: 'lumina_core',
    role: 'Native Rust core library',
    description:
      'Compiled directly into the desktop binary with zero Node.js bridge overhead. Implements multithreaded Rayon disk scanning, sub-millisecond fuzzy search, and knowledge graph construction.',
    highlights: ['Rayon parallel vault indexer', 'Sub-millisecond fuzzy matcher', 'Graph node/edge topology builder'],
  },
  {
    path: 'src-tauri/',
    label: 'src-tauri',
    role: 'Tauri 2.0 backend & OS layer',
    description:
      'Hosts window specs (tauri.conf.json), Cargo workspace config, async IPC handlers running heavy work inside spawn_blocking, raw binary streaming via tauri::ipc::Response, and the portable-pty terminal manager.',
    highlights: ['tauri.conf.json security bundle', 'spawn_blocking offloaded tasks', 'ConPTY / POSIX PTY shell engine'],
  },
  {
    path: 'src/renderer/src/ui/',
    label: 'renderer/ui',
    role: 'React 19 interface & primitives',
    description:
      'Modular DRY UI design system primitives alongside the CodeMirror 6 editor, spatial .canvas whiteboard, 2D/3D knowledge graph viewports, 18 studio themes, App Backdrop, and 28-locale RTL engine.',
    highlights: ['CodeMirror 6 authoring surface', 'Islands UI & custom popovers', '14 dark + 4 light studio themes'],
  },
  {
    path: 'brain/',
    label: 'brain',
    role: 'Repository specs & guides',
    description:
      'Authoritative internal engineering documentation stored directly alongside source code: purpose.md (architecture), lumina.md (themes & UX), and shortcuts.md (complete keybinding map).',
    highlights: ['purpose.md — architecture & flow', 'lumina.md — themes & UX principles', 'shortcuts.md — keybinding map'],
  },
];
