"use client";

import NextLink from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { SearchIcon, XIcon } from "@/components/icons";
import { useI18n } from "@/i18n/client";

export type FilterChip = { value: string; label: string };

/** Search box and category chips. Both live in the URL, so results can be shared and go back. */
export function MealFilters({
  query,
  active,
  chips,
}: {
  query: string;
  active: string;
  chips: FilterChip[];
}) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [text, setText] = useState(query);
  const [pending, startTransition] = useTransition();

  /** Current URL with some params changed. A new search or filter starts from the top of the list. */
  const href = (patch: Record<string, string>) => {
    const params = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(patch)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("n");
    const search = params.toString();
    return search ? `${pathname}?${search}` : pathname;
  };

  // Search as you type, once typing pauses.
  useEffect(() => {
    const next = text.trim();
    if (next === query) return;
    const timer = setTimeout(() => {
      startTransition(() => router.replace(href({ q: next }), { scroll: false }));
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to typing
  }, [text]);

  return (
    <div className="sticky top-14 z-20 -mx-4 bg-frost/95 px-4 pt-1 pb-3 backdrop-blur md:top-16 md:-mx-6 md:px-6">
      <label className="relative block">
        <span className="sr-only">{t.browse.search}</span>
        <SearchIcon className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-ink-soft" />
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.browse.searchPlaceholder}
          maxLength={60}
          enterKeyHint="search"
          className={`w-full rounded-full border border-shelf bg-card py-3 ps-12 pe-11 text-base text-ink placeholder:text-ink-soft/60 focus:border-basil focus:outline-none [&::-webkit-search-cancel-button]:hidden ${
            pending ? "animate-pulse" : ""
          }`}
        />
        {text ? (
          <button
            type="button"
            onClick={() => setText("")}
            aria-label={t.browse.clearSearch}
            className="absolute end-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-ink-soft hover:bg-frost-deep"
          >
            <XIcon className="size-4" />
          </button>
        ) : null}
      </label>
      <nav aria-label={t.browse.filters} className="scrollbar-thin -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-2">
        {chips.map((chip) => {
          const isActive = chip.value === active;
          return (
            <NextLink
              key={chip.value}
              href={href({ c: chip.value })}
              replace
              scroll={false}
              aria-current={isActive ? "page" : undefined}
              className="shrink-0 rounded-full border border-shelf bg-card px-3.5 py-1.5 text-sm font-medium whitespace-nowrap text-ink transition-colors hover:border-ink/30 aria-[current=page]:border-ink aria-[current=page]:bg-ink aria-[current=page]:text-frost"
            >
              {chip.label}
            </NextLink>
          );
        })}
      </nav>
    </div>
  );
}
