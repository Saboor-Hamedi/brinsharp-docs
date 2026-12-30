/* ============================================================================
 * Authentic preview data extracted from Saboor-Hamedi/lumina (lumina-language)
 * Themes live in ./luminaThemes.ts to keep every module compact and focused.
 * ============================================================================ */

export {
  ACCENT_SWATCHES,
  LUMINA_THEMES,
  type LuminaThemePreset,
} from './luminaThemes';

export interface LocaleItem {
  code: string;
  shortCode: string;
  nativeName: string;
  englishName: string;
  dir: 'ltr' | 'rtl';
}

export const LUMINA_LOCALES: LocaleItem[] = [
  { code: 'prs', shortCode: 'DR', nativeName: 'دری', englishName: 'Dari', dir: 'rtl' },
  { code: 'en', shortCode: 'EN', nativeName: 'English', englishName: 'English', dir: 'ltr' },
  { code: 'id', shortCode: 'ID', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian', dir: 'ltr' },
  { code: 'fa', shortCode: 'FA', nativeName: 'فارسی', englishName: 'Persian', dir: 'rtl' },
  { code: 'ar', shortCode: 'AR', nativeName: 'العربية', englishName: 'Arabic', dir: 'rtl' },
  { code: 'es', shortCode: 'ES', nativeName: 'Español', englishName: 'Spanish', dir: 'ltr' },
  { code: 'de', shortCode: 'DE', nativeName: 'Deutsch', englishName: 'German', dir: 'ltr' },
  { code: 'zh', shortCode: 'ZH', nativeName: '简体中文', englishName: 'Chinese (Simplified)', dir: 'ltr' },
  { code: 'fr', shortCode: 'FR', nativeName: 'Français', englishName: 'French', dir: 'ltr' },
  { code: 'ja', shortCode: 'JA', nativeName: '日本語', englishName: 'Japanese', dir: 'ltr' },
  { code: 'ko', shortCode: 'KO', nativeName: '한국어', englishName: 'Korean', dir: 'ltr' },
  { code: 'pt', shortCode: 'PT', nativeName: 'Português', englishName: 'Portuguese', dir: 'ltr' },
  { code: 'tr', shortCode: 'TR', nativeName: 'Türkçe', englishName: 'Turkish', dir: 'ltr' },
  { code: 'ru', shortCode: 'RU', nativeName: 'Русский', englishName: 'Russian', dir: 'ltr' },
  { code: 'hi', shortCode: 'HI', nativeName: 'हिन्दी', englishName: 'Hindi', dir: 'ltr' },
  { code: 'it', shortCode: 'IT', nativeName: 'Italiano', englishName: 'Italian', dir: 'ltr' },
  { code: 'vi', shortCode: 'VI', nativeName: 'Tiếng Việt', englishName: 'Vietnamese', dir: 'ltr' },
  { code: 'nl', shortCode: 'NL', nativeName: 'Nederlands', englishName: 'Dutch', dir: 'ltr' },
  { code: 'ur', shortCode: 'UR', nativeName: 'اردو', englishName: 'Urdu', dir: 'rtl' },
  { code: 'pl', shortCode: 'PL', nativeName: 'Polski', englishName: 'Polish', dir: 'ltr' },
  { code: 'uk', shortCode: 'UK', nativeName: 'Українська', englishName: 'Ukrainian', dir: 'ltr' },
  { code: 'th', shortCode: 'TH', nativeName: 'ไทย', englishName: 'Thai', dir: 'ltr' },
  { code: 'sv', shortCode: 'SV', nativeName: 'Svenska', englishName: 'Swedish', dir: 'ltr' },
  { code: 'ms', shortCode: 'MS', nativeName: 'Bahasa Melayu', englishName: 'Malay', dir: 'ltr' },
  { code: 'el', shortCode: 'EL', nativeName: 'Ελληνικά', englishName: 'Greek', dir: 'ltr' },
  { code: 'cs', shortCode: 'CS', nativeName: 'Čeština', englishName: 'Czech', dir: 'ltr' },
  { code: 'ro', shortCode: 'RO', nativeName: 'Română', englishName: 'Romanian', dir: 'ltr' },
  { code: 'bn', shortCode: 'BN', nativeName: 'বাংলা', englishName: 'Bengali', dir: 'ltr' },
];

export interface LocalizedUiCopy {
  search: string;
  notes: string;
  details: string;
  outline: string;
  backlinks: string;
  properties: string;
  stats: string;
  askAi: string;
  localGraph: string;
  learned: string;
  words: string;
}

export const UI_COPY: Record<string, LocalizedUiCopy> = {
  en: {
    search: 'Search notes...',
    notes: 'NOTES',
    details: 'Details',
    outline: 'Outline',
    backlinks: 'Backlinks',
    properties: 'PROPERTIES',
    stats: 'STATISTICS',
    askAi: 'Ask AI',
    localGraph: 'Local Graph',
    learned: 'Learned',
    words: 'words',
  },
  prs: {
    search: 'جستجوی یادداشت‌ها...',
    notes: 'یادداشت',
    details: 'جزئیات',
    outline: 'سرفصل‌ها',
    backlinks: 'پیوندها',
    properties: 'ویژگی‌ها',
    stats: 'آمار',
    askAi: 'از هوش مصنوعی بپرس',
    localGraph: 'گراف محلی',
    learned: 'آموخته شده',
    words: 'واژه',
  },
  fa: {
    search: 'جستجوی یادداشت‌ها...',
    notes: 'یادداشت',
    details: 'جزئیات',
    outline: 'سرفصل‌ها',
    backlinks: 'بک‌لینک‌ها',
    properties: 'ویژگی‌ها',
    stats: 'آمار',
    askAi: 'پرسش از هوش مصنوعی',
    localGraph: 'گراف محلی',
    learned: 'یادگرفته شده',
    words: 'کلمه',
  },
  ar: {
    search: 'البحث في الملاحظات...',
    notes: 'ملاحظات',
    details: 'التفاصيل',
    outline: 'المخطط',
    backlinks: 'الروابط',
    properties: 'الخصائص',
    stats: 'الإحصائيات',
    askAi: 'اسأل الذكاء',
    localGraph: 'رسم محلي',
    learned: 'مكتمل',
    words: 'كلمة',
  },
  ur: {
    search: 'نوٹس تلاش کریں...',
    notes: 'نوٹس',
    details: 'تفصیلات',
    outline: 'خاکہ',
    backlinks: 'روابط',
    properties: 'خصوصیات',
    stats: 'اعداد و شمار',
    askAi: 'AI سے پوچھیں',
    localGraph: 'مقامی گراف',
    learned: 'مکمل',
    words: 'الفاظ',
  },
  fr: {
    search: 'Rechercher...',
    notes: 'NOTES',
    details: 'Détails',
    outline: 'Plan',
    backlinks: 'Rétroliens',
    properties: 'PROPRIÉTÉS',
    stats: 'STATISTIQUES',
    askAi: 'Demander à IA',
    localGraph: 'Graphe local',
    learned: 'Appris',
    words: 'mots',
  },
  es: {
    search: 'Buscar notas...',
    notes: 'NOTAS',
    details: 'Detalles',
    outline: 'Esquema',
    backlinks: 'Enlaces',
    properties: 'PROPIEDADES',
    stats: 'ESTADÍSTICAS',
    askAi: 'Preguntar IA',
    localGraph: 'Grafo local',
    learned: 'Aprendido',
    words: 'palabras',
  },
  de: {
    search: 'Notizen suchen...',
    notes: 'NOTIZEN',
    details: 'Details',
    outline: 'Gliederung',
    backlinks: 'Backlinks',
    properties: 'EIGENSCHAFTEN',
    stats: 'STATISTIKEN',
    askAi: 'KI fragen',
    localGraph: 'Lokaler Graph',
    learned: 'Gelernt',
    words: 'Wörter',
  },
};

export interface SimFolder {
  id: string;
  name: string;
  count: number;
  children?: { id: string; label: string; isNoteId?: string }[];
}

export const VAULT_FOLDERS: SimFolder[] = [
  { id: 'adv-sql', name: 'Advanced SQL', count: 6 },
  { id: 'algos', name: 'Algorithms', count: 6 },
  {
    id: 'best-structure',
    name: 'Best Structure',
    count: 6,
    children: [
      { id: 'c1', label: 'config secrets', isNoteId: 'config-secrets' },
      { id: 'c2', label: 'Database Layer', isNoteId: 'database-layer' },
      { id: 'c3', label: 'folder layout' },
      { id: 'c4', label: 'layered app' },
    ],
  },
  { id: 'cyber', name: 'Cybersecurity', count: 6 },
  { id: 'ds', name: 'Data Science', count: 9 },
  { id: 'dl', name: 'Deep Learning', count: 6 },
  { id: 'docker', name: 'Docker', count: 8 },
  {
    id: 'nuclear',
    name: 'Nuclear Knowledge Gr...',
    count: 9,
    children: [
      { id: 'n-reactor', label: 'Building Reactor Graph Python', isNoteId: 'reactor-graph' },
      { id: 'n-core', label: 'Supabase Edge function', isNoteId: 'edge-function' },
    ],
  },
];

export interface SimNote {
  id: string;
  uid: string;
  tabLabel: string;
  title: string;
  folder: string;
  date: string;
  language: string;
  tags: string[];
  mentions: number;
  isPinned: boolean;
  progress: number;
  learned: boolean;
  callout: string;
  calloutLinks: string[];
  h2: string;
  code: string;
  rawBody: string;
}

export const INITIAL_NOTES: SimNote[] = [
  {
    id: 'reactor-graph',
    uid: 'note-c1c481c1a1aa743d…',
    tabLabel: 'Building Reactor Graph…',
    title: 'Building Reactor Graph Python',
    folder: 'Nuclear Knowledge Graph',
    date: '10/19/2026',
    language: 'markdown',
    tags: ['graph', 'python'],
    mentions: 3,
    isPinned: false,
    progress: 14,
    learned: true,
    callout:
      'Lesson 3 of our knowledge graph series connects reactor_core and fuel_rod triples directly inside your local [[lumina_core]] vault using plain UTF-8 files.',
    calloutLinks: ['lumina_core', 'Database Layer'],
    h2: 'The 30-Line Graph Builder',
    code: `triples = [
    ("PWR", "is_a", "ReactorType"),
    ("Core", "part_of", "PWR"),
    ("Vessel", "contains", "Core"),
    ("FuelRod", "part_of", "Core"),
    ("FuelRod", "made_of", "Uranium"),
    ("Cladding", "made_of", "Steel"),
]`,
    rawBody: `# Building Reactor Graph Python

Date: 10/19/2026

> Lesson 3 connects reactor_core and fuel_rod triples inside your local [[lumina_core]] vault.

## The 30-Line Graph Builder

\`\`\`python
triples = [
    ("PWR", "is_a", "ReactorType"),
    ("Core", "part_of", "PWR"),
    ("Vessel", "contains", "Core"),
    ("FuelRod", "part_of", "Core"),
    ("FuelRod", "made_of", "Uranium"),
    ("Cladding", "made_of", "Steel"),
]
\`\`\``,
  },
  {
    id: 'database-layer',
    uid: 'note-8a2f1e04b9c12011…',
    tabLabel: 'Database Layer',
    title: 'Database Layer',
    folder: 'Best Structure',
    date: '10/14/2026',
    language: 'markdown',
    tags: ['sqlite', 'rust'],
    mentions: 2,
    isPinned: true,
    progress: 82,
    learned: true,
    callout:
      'All metadata indexes stay local on disk with zero cloud lock-in. Sync your raw .md and .canvas files with Git, iCloud, or Syncthing.',
    calloutLinks: ['config secrets', 'Building Reactor Graph Python'],
    h2: 'Tauri 2.0 + Rayon Core',
    code: `pub async fn scan_vault(path: PathBuf) -> Result<Vec<NoteMeta>> {
    tauri::async_runtime::spawn_blocking(move || {
        lumina_core::index_parallel(&path)
    }).await?
}`,
    rawBody: `# Database Layer

Date: 10/14/2026

> All metadata indexes stay local on disk with zero cloud lock-in.

## Tauri 2.0 + Rayon Core

\`\`\`rust
pub async fn scan_vault(path: PathBuf) -> Result<Vec<NoteMeta>> {
    tauri::async_runtime::spawn_blocking(move || {
        lumina_core::index_parallel(&path)
    }).await?
}
\`\`\``,
  },
  {
    id: 'edge-function',
    uid: 'note-4d91b7c3e208f512…',
    tabLabel: 'Supabase Edge function',
    title: 'Supabase Edge function',
    folder: 'Nuclear Knowledge Graph',
    date: '10/11/2026',
    language: 'typescript',
    tags: ['api', 'sync'],
    mentions: 1,
    isPinned: false,
    progress: 48,
    learned: false,
    callout:
      'Optional share endpoints publish read-only snapshots of a single note without ever moving your primary Markdown vault off your machine.',
    calloutLinks: ['Database Layer'],
    h2: 'Minimal Handler',
    code: `Deno.serve(async (req) => {
  const { slug } = await req.json();
  return new Response(
    JSON.stringify({ ok: true, slug }),
    { headers: { "Content-Type": "application/json" } }
  );
});`,
    rawBody: `# Supabase Edge function

Date: 10/11/2026

> Optional share endpoints publish read-only snapshots without moving your vault off disk.

## Minimal Handler

\`\`\`ts
Deno.serve(async (req) => {
  const { slug } = await req.json();
  return new Response(JSON.stringify({ ok: true, slug }));
});
\`\`\``,
  },
  {
    id: 'config-secrets',
    uid: 'note-9f02a6c4d812e309…',
    tabLabel: 'config secrets',
    title: 'config secrets',
    folder: 'Best Structure',
    date: '10/08/2026',
    language: 'markdown',
    tags: ['security', 'env'],
    mentions: 1,
    isPinned: true,
    progress: 100,
    learned: true,
    callout:
      'Keep provider keys out of git repositories. Configure local Ollama offline or store optional cloud API tokens safely inside OS keychain storage.',
    calloutLinks: ['Database Layer'],
    h2: 'Local Environment Keys',
    code: `LUMINA_OLLAMA_HOST=http://127.0.0.1:11434
LUMINA_DEFAULT_MODEL=llama3.2
LUMINA_AI_DIFF_APPROVAL=required`,
    rawBody: `# config secrets

Date: 10/08/2026

> Keep provider keys out of git repositories.

## Local Environment Keys

\`\`\`env
LUMINA_OLLAMA_HOST=http://127.0.0.1:11434
LUMINA_DEFAULT_MODEL=llama3.2
LUMINA_AI_DIFF_APPROVAL=required
\`\`\``,
  },
];

export interface CanvasNode {
  id: string;
  label: string;
  sub: string;
  kind: 'rect' | 'db' | 'sticky' | 'diamond';
  x: number;
  y: number;
}

export const INITIAL_CANVAS_NODES: CanvasNode[] = [
  { id: 'n1', label: 'Local Vault', sub: '.md & .canvas', kind: 'db', x: 26, y: 92 },
  { id: 'n2', label: 'lumina_core', sub: 'Rayon + search', kind: 'rect', x: 204, y: 38 },
  { id: 'n3', label: 'Islands UI', sub: '28 locales · RTL', kind: 'rect', x: 204, y: 152 },
  { id: 'n4', label: 'AI Diff Gate', sub: 'Approve / Undo', kind: 'diamond', x: 388, y: 92 },
  { id: 'n5', label: 'Drag any card', sub: 'sticky note', kind: 'sticky', x: 388, y: 204 },
];

export const CANVAS_LINKS: [string, string][] = [
  ['n1', 'n2'],
  ['n1', 'n3'],
  ['n2', 'n4'],
  ['n3', 'n4'],
];

export const LOCAL_GRAPH_NODES = [
  { id: 'center', x: 165, y: 92, r: 10, color: '#f59e0b', label: 'Building Reactor Graph Python' },
  { id: 'g1', x: 96, y: 40, r: 7, color: '#38bdf8' },
  { id: 'g2', x: 155, y: 46, r: 7, color: '#38bdf8' },
  { id: 'g3', x: 212, y: 54, r: 7, color: '#38bdf8' },
  { id: 'g4', x: 112, y: 104, r: 7, color: '#38bdf8' },
  { id: 'g5', x: 222, y: 102, r: 7, color: '#38bdf8' },
  { id: 'g6', x: 120, y: 152, r: 7, color: '#38bdf8' },
  { id: 'g7', x: 168, y: 168, r: 7, color: '#38bdf8' },
  { id: 'g8', x: 216, y: 148, r: 7, color: '#38bdf8' },
];

export const LOCAL_GRAPH_EDGES: [string, string][] = [
  ['center', 'g1'],
  ['center', 'g2'],
  ['center', 'g3'],
  ['center', 'g4'],
  ['center', 'g5'],
  ['center', 'g6'],
  ['center', 'g7'],
  ['center', 'g8'],
  ['g1', 'g2'],
  ['g2', 'g3'],
  ['g1', 'g4'],
  ['g3', 'g5'],
  ['g4', 'g6'],
  ['g6', 'g7'],
  ['g7', 'g8'],
  ['g5', 'g8'],
];
