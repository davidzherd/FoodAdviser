/** Shared class strings so buttons and fields look the same everywhere. */
export const buttonClass = {
  primary:
    "inline-flex items-center justify-center gap-2 rounded-full bg-basil px-5 py-3 text-sm font-semibold text-on-basil transition-colors hover:bg-basil-deep disabled:opacity-60",
  dark: "inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-frost transition-colors hover:bg-ink/85 disabled:opacity-60",
  ghost:
    "inline-flex items-center justify-center gap-2 rounded-full border border-shelf bg-card px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-ink/30 disabled:opacity-60",
};

export const fieldClass =
  "w-full rounded-xl border border-field-edge bg-card px-3.5 py-3 text-base text-ink placeholder:text-ink-soft/60 focus:border-basil focus:ring-3 focus:ring-basil/30 focus:outline-none aria-invalid:border-tomato-ink";

export const labelClass = "mb-1.5 block text-sm font-semibold";
