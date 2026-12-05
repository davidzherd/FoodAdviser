"use client";

import Image from "next/image";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/client";
import { Drawer } from "./drawer";
import { CheckIcon, ChevronUpDownIcon, PlusIcon, SearchIcon, XIcon } from "./icons";
import { fieldClass } from "./styles";

export type PickerIngredient = { id: number; name: string; imageUrl: string | null };

const LIMIT = 60;

function Thumb({ src }: { src: string | null }) {
  return src ? (
    <Image src={src} alt="" width={32} height={32} unoptimized loading="lazy" className="size-8 shrink-0 object-contain" />
  ) : (
    <span aria-hidden className="size-8 shrink-0 rounded-full bg-frost-deep" />
  );
}

/**
 * Ingredient field for the recipe form. Opens a searchable sheet of the catalogue;
 * anything not in it can be added as typed.
 */
export function IngredientPicker({
  catalog,
  value,
  onChange,
  label,
  className = "",
}: {
  catalog: PickerIngredient[];
  value: string;
  onChange: (name: string) => void;
  /** Accessible name of the field, e.g. "Ingredient 2". */
  label: string;
  className?: string;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  // Render the (long) list only once this field's sheet has been opened.
  const [opened, setOpened] = useState(false);
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const deferred = useDeferredValue(query);

  const byName = useMemo(
    () => new Map(catalog.map((i) => [i.name.toLowerCase(), i])),
    [catalog],
  );
  const current = byName.get(value.trim().toLowerCase());

  const results = useMemo(() => {
    const q = deferred.trim().toLowerCase();
    if (!q) return catalog.slice(0, LIMIT);
    return catalog
      .filter((i) => i.name.toLowerCase().includes(q))
      .sort(
        (a, b) =>
          Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q)),
      )
      .slice(0, LIMIT);
  }, [catalog, deferred]);

  const typed = query.trim();
  const showCustom = typed.length > 0 && !byName.has(typed.toLowerCase());

  const choose = (name: string) => {
    onChange(name);
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        aria-label={value ? `${label}: ${value}` : label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setQuery("");
          setOpened(true);
          setOpen(true);
        }}
        className={`${fieldClass} flex items-center gap-2 py-2.5 text-start ${className}`}
      >
        {value ? <Thumb src={current?.imageUrl ?? null} /> : null}
        <span className={`min-w-0 flex-1 truncate ${value ? "" : "text-ink-soft/60"}`}>
          {value || t.form.chooseIngredient}
        </span>
        <ChevronUpDownIcon className="size-4 shrink-0 text-ink-soft" />
      </button>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title={t.picker.ingredientTitle}
        description={label}
        initialFocus={search}
      >
        <div className="sticky top-0 z-10 -mx-4 bg-sheet px-4 pb-3">
          <label className="relative block">
            <span className="sr-only">{t.picker.search}</span>
            <SearchIcon className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-ink-soft" />
            <input
              ref={search}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                // This sheet sits inside the recipe form: Enter picks instead of submitting.
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (showCustom) choose(typed);
                  else if (results[0]) choose(results[0].name);
                }
              }}
              placeholder={t.picker.search}
              autoComplete="off"
              enterKeyHint="done"
              className="h-11 w-full rounded-xl bg-frost-deep ps-11 pe-10 text-base text-ink placeholder:text-ink-soft/70 focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  search.current?.focus();
                }}
                aria-label={t.fridge.clearSearch}
                className="absolute end-2.5 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full bg-ink-soft/40 text-card"
              >
                <XIcon className="size-3.5" strokeWidth={2.6} />
              </button>
            ) : null}
          </label>
          {!typed ? <p className="mt-2 px-1 text-xs text-ink-soft">{t.picker.typeToSearch}</p> : null}
        </div>

        {opened ? (
        <div className="overflow-hidden rounded-2xl bg-card">
          {showCustom ? (
            <button
              type="button"
              onClick={() => choose(typed)}
              className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-start hover:bg-frost-deep/50 active:bg-frost-deep"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-basil-pale text-basil-deep">
                <PlusIcon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{fmt(t.picker.useCustom, { query: typed })}</span>
                <span className="block text-xs text-ink-soft">{t.picker.useCustomHint}</span>
              </span>
            </button>
          ) : null}
          {results.map((item) => {
            const selected = current?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => choose(item.name)}
                className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-start not-first:border-t not-first:border-shelf/60 hover:bg-frost-deep/50 active:bg-frost-deep"
              >
                <Thumb src={item.imageUrl} />
                <span className="min-w-0 flex-1 truncate font-medium">{item.name}</span>
                {selected ? <CheckIcon className="size-5 shrink-0 text-basil" /> : null}
              </button>
            );
          })}
        </div>
        ) : null}
      </Drawer>
    </>
  );
}
