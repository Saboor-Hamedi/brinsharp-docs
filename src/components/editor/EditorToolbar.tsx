import { LuminaDropdown } from '../LuminaDropdown';

const CODE_LANGS = [
  { value: 'ts', label: 'TypeScript' },
  { value: 'rust', label: 'Rust' },
  { value: 'bash', label: 'Bash' },
  { value: 'json', label: 'JSON' },
  { value: 'css', label: 'CSS' },
  { value: 'html', label: 'HTML' },
  { value: 'md', label: 'Markdown' },
];

interface EditorToolbarProps {
  codeLang: string;
  onCodeLangChange: (lang: string) => void;
  onInsert: (before: string, after?: string, placeholder?: string) => void;
}

export function EditorToolbar({ codeLang, onCodeLangChange, onInsert }: EditorToolbarProps) {
  const buttons = [
    { label: 'H2', action: () => onInsert('\n## ', '\n', 'Heading') },
    { label: 'H3', action: () => onInsert('\n### ', '\n', 'Subheading') },
    { label: 'Bold', action: () => onInsert('**', '**', 'bold text') },
    { label: 'Italic', action: () => onInsert('*', '*', 'italic text') },
    { label: 'Link', action: () => onInsert('[', '](https://)', 'link text') },
    { label: 'Code', action: () => onInsert('`', '`', 'code') },
    { label: 'Note', action: () => onInsert('\n> **Note:** ', '\n', 'Helpful context') },
    { label: 'Tip', action: () => onInsert('\n> **Tip:** ', '\n', 'Pro tip') },
    { label: 'Warn', action: () => onInsert('\n> **Warning:** ', '\n', 'Important caveat') },
    { label: 'List', action: () => onInsert('\n- ', '\n', 'List item') },
    { label: 'Task', action: () => onInsert('\n- [ ] ', '\n', 'Checklist item') },
    {
      label: 'Table',
      action: () =>
        onInsert('\n| Column A | Column B |\n| --- | --- |\n| Value 1 | Value 2 |\n', '', ''),
    },
    { label: 'HR', action: () => onInsert('\n---\n', '', '') },
  ];

  return (
    <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-[var(--line)] bg-[var(--soft)]/60 px-3 py-1.5 sm:flex-wrap sm:px-4">
      <div className="flex shrink-0 flex-nowrap items-center gap-1 sm:flex-wrap">
        {buttons.map((btn) => (
          <button
            key={btn.label}
            type="button"
            onClick={btn.action}
            className="min-h-[36px] shrink-0 rounded-md px-2.5 py-1 text-xs font-medium text-[var(--muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text)] sm:min-h-0 sm:px-2 sm:text-[11px]"
          >
            {btn.label}
          </button>
        ))}

        <div className="ml-1 flex shrink-0 items-center gap-1 border-l border-[var(--line)] pl-2">
          <div className="w-28 shrink-0">
            <LuminaDropdown
              ariaLabel="Code block language"
              value={codeLang}
              onChange={onCodeLangChange}
              size="sm"
              fullWidth
              searchable={false}
              options={CODE_LANGS}
            />
          </div>
          <button
            type="button"
            onClick={() => onInsert(`\n\`\`\`${codeLang}\n`, '\n```\n', 'code')}
            className="min-h-[36px] shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium text-[var(--signal)] transition-colors hover:bg-[var(--signal-soft)] sm:min-h-0 sm:px-2 sm:text-[11px]"
          >
            + Block
          </button>
        </div>
      </div>
    </div>
  );
}
