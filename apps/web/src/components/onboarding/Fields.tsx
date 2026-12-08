import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import type { Option } from './options';

/** Reusable mobile-first form controls for the onboarding wizard. */

export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="label !mb-0">
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs text-gym-text-dim">{hint}</p> : null}
    </div>
  );
}

interface NumberInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  hint?: string;
  suffix?: string;
}

export function NumberInput({
  label,
  value,
  onValueChange,
  hint,
  suffix,
  ...inputProps
}: NumberInputProps) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <div className="relative">
        <input
          {...inputProps}
          id={id}
          type="number"
          inputMode="decimal"
          className="input pr-12"
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
        />
        {suffix ? (
          <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-gym-text-dim">
            {suffix}
          </span>
        ) : null}
      </div>
    </Field>
  );
}

interface ChoiceGroupProps<T extends string | number> {
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  columns?: 1 | 2 | 3;
}

export function ChoiceGroup<T extends string | number>({
  label,
  options,
  value,
  onChange,
  columns = 2,
}: ChoiceGroupProps<T>) {
  const columnClass =
    columns === 1
      ? 'grid-cols-1'
      : columns === 3
        ? 'grid-cols-3'
        : 'grid-cols-2';
  return (
    <div role="group" aria-label={label} className="space-y-2">
      <p className="label !mb-0">{label}</p>
      <div className={`grid gap-2 ${columnClass}`}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={String(option.value)}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option.value)}
              className={`min-h-11 rounded-xl border px-3 py-2 text-left text-sm font-medium transition-colors ${
                selected
                  ? 'border-gym-primary bg-gym-primary/15 text-gym-primary'
                  : 'border-gym-border bg-gym-surface-elevated text-gym-text hover:border-gym-text-dim'
              }`}
            >
              <span className="block">{option.label}</span>
              {option.description ? (
                <span className="mt-0.5 block text-[11px] font-normal leading-snug text-gym-text-dim">
                  {option.description}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface ChipGroupProps<T extends string> {
  label: string;
  options: readonly Option<T>[];
  selected: readonly T[];
  onToggle: (value: T) => void;
}

export function ChipGroup<T extends string>({
  label,
  options,
  selected,
  onToggle,
}: ChipGroupProps<T>) {
  return (
    <div role="group" aria-label={label} className="space-y-2">
      <p className="label !mb-0">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = selected.includes(option.value);
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(option.value)}
              className={`min-h-10 rounded-full border px-3 text-sm font-medium transition-colors ${
                active
                  ? 'border-gym-primary bg-gym-primary/15 text-gym-primary'
                  : 'border-gym-border bg-gym-surface-elevated text-gym-text-muted hover:text-gym-text'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function NoneChip({
  active,
  onClick,
}: {
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-10 rounded-full border px-3 text-sm font-medium transition-colors ${
        active
          ? 'border-gym-success bg-gym-success/15 text-gym-success'
          : 'border-gym-border bg-gym-surface-elevated text-gym-text-muted hover:text-gym-text'
      }`}
    >
      None
    </button>
  );
}

export function CheckboxRow({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gym-border bg-gym-surface-elevated p-3 text-sm leading-relaxed">
      <input
        type="checkbox"
        className="mt-0.5 h-5 w-5 shrink-0 rounded accent-gym-primary"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="text-gym-text-muted">{children}</span>
    </label>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="rounded-xl border border-gym-danger/40 bg-gym-danger/10 px-3 py-2 text-sm text-gym-danger"
    >
      {message}
    </p>
  );
}

export function SectionHeading({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="space-y-1">
      <h2 className="text-lg font-semibold">{title}</h2>
      {description ? (
        <p className="text-sm leading-relaxed text-gym-text-muted">
          {description}
        </p>
      ) : null}
    </div>
  );
}
