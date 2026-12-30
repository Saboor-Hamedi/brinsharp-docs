import { memo } from 'react';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  ariaLabel?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  labelPosition?: 'left' | 'right';
  className?: string;
}

/**
 * Accessible, zero-bloat toggle switch built on role="switch".
 * Keeps a clean <label> + <span> structure so focus and click targets stay natural.
 */
export const ToggleSwitch = memo(function ToggleSwitch({
  checked,
  onChange,
  label,
  ariaLabel,
  disabled = false,
  size = 'sm',
  labelPosition = 'right',
  className = '',
}: ToggleSwitchProps) {
  const isSm = size === 'sm';
  const trackClasses = isSm ? 'h-5 w-9' : 'h-6 w-11';
  const thumbClasses = isSm ? 'h-3.5 w-3.5' : 'h-4.5 w-4.5';
  const translateClass = checked
    ? isSm
      ? 'translate-x-[18px]'
      : 'translate-x-[22px]'
    : 'translate-x-[3px]';

  const switchButton = (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel ?? label}
      disabled={disabled}
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
      className={`lumina-focus-ring relative inline-flex shrink-0 items-center rounded-full border transition-colors duration-200 ease-out ${trackClasses} ${
        checked
          ? 'border-[var(--signal)] bg-[var(--signal)]'
          : 'border-[var(--line-strong)] bg-[var(--soft)] hover:bg-[var(--surface-elevated)]'
      } ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none inline-block rounded-full bg-white shadow-sm transition-transform duration-200 ease-out ${thumbClasses} ${translateClass}`}
      />
    </button>
  );

  if (!label) {
    return <span className={`inline-flex items-center ${className}`}>{switchButton}</span>;
  }

  return (
    <label
      className={`inline-flex select-none items-center gap-2 text-xs font-medium transition-colors ${
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
      } ${checked ? 'text-[var(--text)]' : 'text-[var(--muted)]'} ${className}`}
    >
      {labelPosition === 'left' && <span>{label}</span>}
      {switchButton}
      {labelPosition === 'right' && <span>{label}</span>}
    </label>
  );
});
