/** Plural forms keyed by Intl.PluralRules category; `other` is always required. */
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

/** "Hello {name}" + { name: "Dana" } -> "Hello Dana" */
export function fmt(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}

/** Picks the right plural form for the language, then fills in {count}. */
export function plural(
  locale: string,
  forms: PluralForms,
  count: number,
  vars: Record<string, string | number> = {},
): string {
  const rule = new Intl.PluralRules(locale).select(count);
  return fmt(forms[rule] ?? forms.other, { count, ...vars });
}

/** "a, b and c" in the right language. */
export function list(locale: string, items: string[]): string {
  return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(items);
}
