import { DocPost } from '../types/docs';

/**
 * Dedicated documentation guides for features introduced in the
 * `lumina-language` branch: App Backdrop, Meta Background covers,
 * 28-language RTL internationalization, and the Islands UI design system.
 */
export const LUMINA_LANGUAGE_POSTS: DocPost[] = [
  {
    id: 'post-backdrop-covers',
    slug: 'app-backdrop-and-meta-backgrounds',
    title: 'App Backdrop & Meta Background Covers',
    excerpt:
      'Frame your desktop workspace with the studio App Backdrop stage and personalize individual notes using Meta Background cover banners backed by 14 bundled wallpapers.',
    categoryId: 'ai-and-themes',
    status: 'published',
    order: 10,
    featured: true,
    tags: ['backdrop', 'wallpapers', 'covers', 'lumina-language'],
    author: 'Saboor Hamedi',
    createdAt: '2026-03-27T09:00:00.000Z',
    updatedAt: '2026-03-28T11:30:00.000Z',
    content: `# App Backdrop & Meta Background Covers

The \`lumina-language\` branch introduces a unified wallpaper system shared between two surfaces: the **App Backdrop** studio frame wrapping the entire desktop window, and **Meta Background** cover banners rendered directly above each note title.

> **Single Source of Truth:** Both surfaces pull from the same 14 bundled studio wallpapers in \`coverWallpapers.ts\` (9 dark and 5 light tones), keeping the workspace cohesive offline with zero external image requests.

## App Backdrop Frame

Open the **Backdrop** popover from the studio header to wrap your Islands window in a subtle atmospheric wallpaper stage.

| Control | Range | Default | Behavior |
| --- | --- | --- | --- |
| Padding | \`0–36 px\` | \`14–16 px\` | Outer frame breathing room around the window shell |
| Corner Radius | \`0–24 px\` | \`14 px\` | Rounded desktop shell framing inside the stage |
| Blur | \`0–24 px\` | \`0 px\` | Expands background layer by \`-24px\` with \`scale(1.04)\` to prevent edge bleed |
| Dim | \`0–65 %\` | \`12 %\` | Subtle dark scrim so active editor text stays crisp |

You can also upload any local image directly into the stage or turn the Backdrop off completely to revert to the quiet accent-tinted ambient shell glow.

## Meta Background Note Covers

Every Markdown note includes a Notion-style cover header right above its title:

- **Empty Slot** — Displays a quiet dashed dot-grid strip with a centered **Add cover** button, quick shuffle, and note timestamp.
- **Gallery, Link & Upload Tabs** — Choose from all 14 bundled studio presets, paste a direct HTTPS image URL, or upload a local file.
- **Vertical Drag Reposition** — Toggle **Reposition** and drag vertically to dial in the exact crop (\`object-position: center N%\`).
- **Shuffle & Remove** — Cycle through wallpapers in one click or clear the cover cleanly without touching the note body.

## Bundled Studio Wallpaper Collection

- **Dark Tones (9):** Emerald Mist, Midnight Rain, Alpine Night, Deep Sea Whale, Ocean Waves, Glacier Glass, Violet Silk, Amber Glass, Dusk Dunes
- **Light Tones (5):** Sonoma Horizon, Coastal Dawn, Silk Ribbon, Rose Quartz, Monochrome Wave`,
  },
  {
    id: 'post-i18n-rtl',
    slug: 'multilingual-and-rtl-support',
    title: '28 Languages & RTL Layout Support',
    excerpt:
      'How Lumina’s locale registry supports 28 languages with native right-to-left (RTL) mirroring for Dari, Persian, Arabic, and Urdu.',
    categoryId: 'workspace',
    status: 'published',
    order: 11,
    featured: true,
    tags: ['i18n', 'rtl', 'languages', 'lumina-language'],
    author: 'Saboor Hamedi',
    createdAt: '2026-03-27T12:00:00.000Z',
    updatedAt: '2026-03-28T14:15:00.000Z',
    content: `# 28 Languages & RTL Layout Support

Lumina treats internationalization as a first-class layout primitive rather than a bolted-on translation file. The \`localeRegistry.ts\` registry ships **28 locales**, including full right-to-left (\`dir="rtl"\`) mirroring.

## Supported RTL Languages

| Code | Short | Native Name | Language | Direction |
| --- | --- | --- | --- | --- |
| \`prs\` | \`DR\` | دری | Dari | RTL |
| \`fa\` | \`FA\` | فارسی | Persian | RTL |
| \`ar\` | \`AR\` | العربية | Arabic | RTL |
| \`ur\` | \`UR\` | اردو | Urdu | RTL |

When an RTL locale is selected in the **Language Switcher** inside the TitleBar, Lumina flips direction on the active shell, popovers, dropdown menus, sidebars, breadcrumbs, and editor prose smoothly—while keeping code blocks readable left-to-right.

## Full 28-Locale Registry

Alongside the four RTL languages, Lumina includes English, Indonesian, Spanish, German, Chinese (Simplified), French, Japanese, Korean, Portuguese, Turkish, Russian, Hindi, Italian, Vietnamese, Dutch, Polish, Ukrainian, Thai, Swedish, Malay, Greek, Czech, Romanian, and Bengali.

## Adding or Extending Strings

1. Register metadata (\`code\`, \`shortCode\`, \`nativeName\`, \`englishName\`, \`dir\`) inside \`localeRegistry.ts\`.
2. Add localized keys for sidebar chrome, inspector tabs, properties, and statistics.
3. Verify both LTR and RTL alignment inside custom portal dropdowns and floating modals.`,
  },
  {
    id: 'post-islands-ui',
    slug: 'islands-ui-and-custom-dropdowns',
    title: 'Islands UI & Custom Dropdown System',
    excerpt:
      'Inside Lumina’s 3-tier Islands shell, ambient accent glow, frameless TitleBar, and portal-rendered dropdowns replacing native browser selects.',
    categoryId: 'workspace',
    status: 'published',
    order: 12,
    featured: false,
    tags: ['islands-ui', 'design-system', 'dropdowns', 'lumina-language'],
    author: 'Saboor Hamedi',
    createdAt: '2026-03-27T15:00:00.000Z',
    updatedAt: '2026-03-28T16:40:00.000Z',
    content: `# Islands UI & Custom Dropdown System

Lumina offers both **Classic UI** (compact joined panels) and **Islands UI** (floating rounded panes separated by quiet hairline gaps over a softly illuminated shell background).

## Three-Tier Visual Hierarchy

- **Tier 1 — Shell / Activity Bar** — Deepest neutral surface with subtle ambient radial glow tinted by your active accent color.
- **Tier 2 — Sidebar & Inspector Islands** — Floating rounded panes with soft borders, persistent scroll positions, and clean iconography.
- **Tier 3 — Active Editor Card** — Maximum contrast writing surface tuned across all **14 dark and 4 light** studio themes.

## Custom Islands Dropdowns

Every selector across Lumina—and across this documentation portal—uses a single custom portal-rendered dropdown component instead of native OS \`<select>\` menus:

- **Consistent Geometry** — \`10px\` corner radius, hairline border, top inner specular highlight, and smooth \`lumina-pop-in\` entrance animation.
- **Built-in Search & Keyboard Nav** — Automatically reveals instant search when lists exceed 6 items, with \`ArrowUp\`, \`ArrowDown\`, \`Enter\`, and \`Escape\` navigation.
- **Rich Items & RTL Awareness** — Supports color swatches, leading icons, grouped sections, descriptions, and automatic \`dir="rtl"\` alignment.
- **Theme-Synced Palettes** — Inherits exact surface, border, and accent tokens from any of the 18 studio themes inside the live preview.

## Frameless TitleBar

The desktop TitleBar uses the crystalline Lumina icon to toggle the left sidebar, centers the active note title, and anchors the **Workspace Switcher**, **Language Switcher**, **Calendar** toggle, and user avatar accent ring on the right—keeping window chrome minimal without clutter.`,
  },
];
