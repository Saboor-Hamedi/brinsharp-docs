import { CalendarDays, FolderOpen, Languages, Maximize2, User } from 'lucide-react';
import luminaLogo from '../../assets/images/lumina-logo.png';
import {
  ACCENT_SWATCHES,
  LUMINA_LOCALES,
  LocaleItem,
  LuminaThemePreset,
} from '../../data/luminaPreviewData';
import { DropdownPalette, LuminaDropdown } from '../LuminaDropdown';

interface PreviewTitleBarProps {
  th: LuminaThemePreset;
  baseAccent: string;
  accent: string;
  accentOverride: string;
  leftOpen: boolean;
  workspaceId: string;
  activeNoteTitle: string;
  activeLocale: LocaleItem;
  localeCode: string;
  dropdownPalette: DropdownPalette;
  onToggleLeft: () => void;
  onWorkspaceChange: (id: string) => void;
  onLocaleChange: (code: string) => void;
  onOpenDailyNote: () => void;
  onAccentChange: (val: string) => void;
  onEnterZen: () => void;
}

export function PreviewTitleBar({
  th,
  baseAccent,
  accent,
  accentOverride,
  leftOpen,
  workspaceId,
  activeNoteTitle,
  activeLocale,
  localeCode,
  dropdownPalette,
  onToggleLeft,
  onWorkspaceChange,
  onLocaleChange,
  onOpenDailyNote,
  onAccentChange,
  onEnterZen,
}: PreviewTitleBarProps) {
  return (
    <div
      className="flex h-[34px] items-center justify-between gap-3 border-b px-2.5 select-none"
      style={{ backgroundColor: th.bgActivityBar, borderColor: th.borderDim }}
    >
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onToggleLeft}
          title={leftOpen ? 'Close Sidebar' : 'Open Sidebar'}
          aria-label="Toggle Explorer Sidebar"
          className="grid h-6 w-6 shrink-0 place-items-center rounded-[5px] transition-colors hover:bg-white/10"
        >
          <img
            src={luminaLogo}
            alt="Brinsharp"
            width={18}
            height={18}
            draggable={false}
            className="h-[18px] w-[18px] object-contain"
          />
        </button>

        <span className="h-3.5 w-px" style={{ backgroundColor: th.borderSubtle }} />

        <LuminaDropdown
          ariaLabel="Switch workspace"
          value={workspaceId}
          onChange={onWorkspaceChange}
          variant="ghost"
          size="xs"
          searchable={false}
          menuWidth={230}
          palette={dropdownPalette}
          leading={<FolderOpen className="h-3.5 w-3.5" style={{ color: th.textAccent }} />}
          options={[
            { value: 'nuclear', label: 'Nuclear Knowledge', description: '249 notes · local vault' },
            { value: 'systems', label: 'Rust Systems', description: 'crates/lumina_core' },
            { value: 'personal', label: 'Personal Journal', description: 'Daily notes & canvas' },
          ]}
        />
      </div>

      <div
        className="hidden min-w-0 truncate text-[11.5px] font-medium md:block"
        style={{ color: th.textMuted }}
      >
        {activeNoteTitle}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <LuminaDropdown
          ariaLabel="Select language"
          value={localeCode}
          onChange={onLocaleChange}
          variant="ghost"
          size="xs"
          align="right"
          menuWidth={232}
          searchPlaceholder="Search 28 languages…"
          palette={dropdownPalette}
          leading={<Languages className="h-3.5 w-3.5" style={{ color: th.textMuted }} />}
          triggerLabel={<span className="font-mono text-[10.5px] font-semibold">{activeLocale.shortCode}</span>}
          options={LUMINA_LOCALES.map((loc) => ({
            value: loc.code,
            label: loc.nativeName,
            description: loc.englishName,
            badge: loc.dir === 'rtl' ? `${loc.shortCode} · RTL` : loc.shortCode,
            keywords: `${loc.englishName} ${loc.nativeName} ${loc.code}`,
            dir: loc.dir,
          }))}
        />

        <button
          type="button"
          title="Daily Note"
          aria-label="Open Daily Note"
          onClick={onOpenDailyNote}
          className="grid h-6 w-6 place-items-center rounded-[5px] transition-colors hover:bg-white/10"
          style={{ color: th.textMuted }}
        >
          <CalendarDays className="h-3.5 w-3.5" />
        </button>

        <LuminaDropdown
          ariaLabel="Theme accent color"
          value={accentOverride}
          onChange={onAccentChange}
          variant="ghost"
          size="xs"
          align="right"
          searchable={false}
          menuWidth={198}
          palette={dropdownPalette}
          triggerLabel={
            <span
              className="grid h-5 w-5 place-items-center rounded-full"
              style={{
                border: `1.5px solid ${accent}`,
                backgroundColor: th.bgPanel,
                color: th.textMuted,
              }}
            >
              <User className="h-3 w-3" />
            </span>
          }
          options={ACCENT_SWATCHES.map((sw) => ({
            value: sw.value,
            label: sw.label,
            swatch: sw.value || baseAccent,
          }))}
        />

        <button
          type="button"
          onClick={onEnterZen}
          title="Zen Mode (Ctrl + .)"
          aria-label="Enter Zen Mode"
          className="grid h-6 w-6 place-items-center rounded-[5px] transition-colors hover:bg-white/10"
          style={{ color: th.textMuted }}
        >
          <Maximize2 className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
