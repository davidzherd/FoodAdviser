"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useMemo, useState, useTransition } from "react";
import { addToGroceries, addToPantry, type NewFridgeItem } from "@/app/actions";
import { Link, useLocalHref } from "@/components/link";
import {
  ArrowRightIcon,
  BasketIcon,
  CheckIcon,
  FridgeIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
} from "@/components/icons";
import { fmt, plural } from "@/i18n/format";
import { useI18n } from "@/i18n/client";
import type { CatalogIngredient } from "@/lib/data";
import { INGREDIENT_CATEGORIES } from "@/lib/ingredient-utils";
import { CATEGORY_EMOJI, ItemImage } from "../item-image";
import { NewItemDrawer } from "../new-item-drawer";

const PAGE = 60;
type Filter = (typeof INGREDIENT_CATEGORIES)[number] | "all";

/**
 * Every ingredient, by group. Tap the ones you have, then "Add to fridge" puts them
 * all in and goes back to the fridge.
 */
export function AddItems({
  catalog: initialCatalog,
  inFridge: initialInFridge,
}: {
  catalog: CatalogIngredient[];
  /** Ids already in the fridge: shown, but not picked again. */
  inFridge: number[];
}) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const localHref = useLocalHref();
  const [inFridge, setInFridge] = useState(() => new Set(initialInFridge));
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(PAGE);
  const [error, setError] = useState(false);
  const [adding, startAdding] = useTransition();

  // Items created here join the list without a reload.
  const [created, setCreated] = useState<NewFridgeItem[]>([]);
  const catalog = useMemo(() => {
    const known = new Set(initialCatalog.map((i) => i.id));
    return [...created.filter((i) => !known.has(i.id)), ...initialCatalog];
  }, [created, initialCatalog]);
  const knownNames = useMemo(
    () => new Set(catalog.map((i) => i.name.toLowerCase())),
    [catalog],
  );
  const [newItemOpen, setNewItemOpen] = useState(false);
  const [newItemKey, setNewItemKey] = useState(0);
  const [newItemName, setNewItemName] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const counts = useMemo(() => {
    const byCategory = new Map<string, number>();
    for (const i of catalog)
      byCategory.set(i.category, (byCategory.get(i.category) ?? 0) + 1);
    return byCategory;
  }, [catalog]);

  const visible = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    if (q) {
      // Names that start with the query first ("egg" before "eggplant" before "nutmeg").
      return catalog
        .filter((i) => i.name.toLowerCase().includes(q))
        .sort(
          (a, b) =>
            Number(!a.name.toLowerCase().startsWith(q)) -
            Number(!b.name.toLowerCase().startsWith(q)),
        );
    }
    return filter === "all"
      ? catalog
      : catalog.filter((i) => i.category === filter);
  }, [catalog, deferredQuery, filter]);
  const shown = visible.slice(0, limit);

  const toggle = (id: number) => {
    setError(false);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openNewItem = (name = "") => {
    setNewItemName(name);
    setNewItemKey((k) => k + 1);
    setNewItemOpen(true);
  };

  // The new item is already in the fridge (the drawer's action puts it there).
  const onItemCreated = (item: NewFridgeItem, existed: boolean) => {
    if (!existed) setCreated((list) => [item, ...list]);
    setInFridge((prev) => new Set(prev).add(item.id));
    setSelected((prev) => {
      const next = new Set(prev);
      next.delete(item.id);
      return next;
    });
    setQuery("");
    showToast(fmt(t.addItems.added, { name: item.name }));
  };

  const showToast = (text: string) => {
    setToast(text);
    setTimeout(() => setToast((now) => (now === text ? null : now)), 2500);
  };

  const [target, setTarget] = useState<"fridge" | "groceries">("fridge");

  // Groceries: stay here, so the user can keep picking.
  const addAllToGroceries = () => {
    setTarget("groceries");
    startAdding(async () => {
      try {
        const count = await addToGroceries([...selected]);
        setSelected(new Set());
        showToast(plural(locale, t.addItems.addedGroceries, count));
      } catch {
        setError(true);
      }
    });
  };

  const addAll = () => {
    setTarget("fridge");
    startAdding(async () => {
      try {
        await addToPantry([...selected]);
        setInFridge((prev) => new Set([...prev, ...selected]));
        setSelected(new Set());
        router.push(localHref("/fridge"));
      } catch {
        setError(true);
      }
    });
  };

  const categories: { value: Filter; label: string; count: number }[] = [
    { value: "all", label: t.fridge.all, count: catalog.length },
    ...INGREDIENT_CATEGORIES.map((c) => ({
      value: c,
      label: t.categories[c],
      count: counts.get(c) ?? 0,
    })),
  ];

  return (
    <div className="pb-44">
      <div className="mb-4 flex items-center gap-3">
        <Link
          href="/fridge"
          aria-label={t.addItems.back}
          title={t.addItems.back}
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-shelf bg-card transition-transform hover:border-ink/30 active:scale-95"
        >
          <ArrowRightIcon className="size-5 -scale-x-100 rtl:scale-x-100" />
        </Link>
        <div className="min-w-0">
          <h1 className="font-display text-3xl leading-none font-extrabold tracking-tight md:text-4xl">
            {t.addItems.title}
          </h1>
          <p className="mt-1 text-sm text-ink-soft md:text-base">
            {t.addItems.lead}
          </p>
        </div>
      </div>

      {/* Search + categories stick under the header while scrolling */}
      <div className="sticky top-14 z-20 -mx-4 bg-frost/95 px-4 pt-1 pb-2 backdrop-blur md:top-16 md:-mx-6 md:px-6">
        <div className="flex gap-2">
          <label className="relative block min-w-0 flex-1">
            <span className="sr-only">{t.fridge.search}</span>
            <SearchIcon className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-ink-soft" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(PAGE);
              }}
              placeholder={t.fridge.searchPlaceholder}
              autoComplete="off"
              enterKeyHint="search"
              className="h-12 w-full rounded-2xl border border-shelf bg-card ps-12 pe-11 text-base placeholder:text-ink-soft/70 focus:border-basil focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t.fridge.clearSearch}
                className="absolute end-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-soft hover:bg-frost"
              >
                <XIcon className="size-4" />
              </button>
            ) : null}
          </label>
          <button
            type="button"
            onClick={() => openNewItem(query.trim())}
            aria-haspopup="dialog"
            title={t.fridge.addItem}
            className="flex h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-ink px-3.5 text-sm font-semibold text-frost transition-transform hover:bg-ink/85 active:scale-95"
          >
            <PlusIcon className="size-5" />
            <span className="hidden sm:inline">{t.addItems.newItem}</span>
            <span className="sr-only sm:hidden">{t.fridge.addItem}</span>
          </button>
        </div>

        {/* Category carousel */}
        <div
          role="tablist"
          aria-label={t.fridge.groups}
          className="scrollbar-thin -mx-4 mt-3 flex snap-x snap-mandatory gap-2.5 overflow-x-auto scroll-px-4 px-4 pt-1 pb-3 md:mx-0 md:scroll-px-0 md:px-0"
        >
          {categories.map((c) => {
            const active = !query && filter === c.value;
            return (
              <button
                key={c.value}
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setFilter(c.value);
                  setQuery("");
                  setLimit(PAGE);
                }}
                className={`flex w-24 shrink-0 snap-start flex-col items-center gap-1 rounded-2xl border-2 px-2 pt-2.5 pb-2 text-center transition-[transform,border-color,background-color,box-shadow] duration-200 active:scale-95 ${
                  active
                    ? "-translate-y-0.5 border-ink bg-card shadow-lg shadow-shade/15"
                    : "border-transparent bg-card/70 hover:border-shelf"
                }`}
              >
                <span
                  aria-hidden
                  className={`text-3xl leading-none transition-transform duration-200 ${active ? "scale-110" : ""}`}
                >
                  {CATEGORY_EMOJI[c.value]}
                </span>
                <span className="line-clamp-1 text-xs font-semibold">
                  {c.label}
                </span>
                <span className="text-[11px] text-ink-soft">{c.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="mt-10 text-center text-ink-soft">
          {query ? fmt(t.fridge.noMatch, { query }) : t.fridge.emptyGroup}
          {query.trim() ? (
            <button
              type="button"
              onClick={() => openNewItem(query.trim())}
              className="mx-auto mt-4 flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-frost"
            >
              <PlusIcon className="size-4" />
              {fmt(t.picker.useCustom, { query: query.trim() })}
            </button>
          ) : null}
        </div>
      ) : (
        <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4 md:gap-3 lg:grid-cols-6">
          {shown.map((item) => {
            const have = inFridge.has(item.id);
            const on = selected.has(item.id);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={have ? undefined : on}
                  disabled={have}
                  onClick={() => toggle(item.id)}
                  className={`relative flex h-full w-full flex-col items-center gap-1.5 rounded-2xl border-2 px-2 pt-3 pb-2.5 text-center transition-[border-color,background-color,transform] active:scale-[0.97] disabled:active:scale-100 ${
                    on
                      ? "border-basil bg-basil-pale/60"
                      : have
                        ? "border-transparent bg-card/50 opacity-60"
                        : "border-transparent bg-card hover:border-shelf"
                  }`}
                >
                  {on ? (
                    <span className="absolute end-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-basil text-on-basil">
                      <CheckIcon className="size-3" />
                    </span>
                  ) : null}
                  {have ? (
                    <span className="absolute end-1.5 top-1.5 rounded-full bg-frost-deep px-1.5 py-px text-[10px] font-bold text-ink-soft">
                      {t.addItems.inFridge}
                    </span>
                  ) : item.isMine ? (
                    <span className="absolute start-1.5 top-1.5 rounded-full bg-yolk px-1.5 py-px text-[10px] font-bold text-on-yolk">
                      {t.fridge.yours}
                    </span>
                  ) : null}
                  <ItemImage item={item} />
                  <span className="line-clamp-2 text-[13px] leading-tight font-medium">
                    {item.name}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {visible.length > shown.length ? (
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={() => setLimit((l) => l + PAGE * 2)}
            className="rounded-full border border-shelf bg-card px-5 py-2.5 text-sm font-semibold hover:border-ink/30"
          >
            {fmt(t.fridge.showMore, { count: visible.length - shown.length })}
          </button>
        </div>
      ) : null}

      <NewItemDrawer
        key={newItemKey}
        open={newItemOpen}
        onClose={() => setNewItemOpen(false)}
        defaultName={newItemName}
        knownNames={knownNames}
        onCreated={onItemCreated}
      />

      {toast ? (
        <div
          role="status"
          className="fixed inset-x-0 top-20 z-40 flex justify-center px-4"
        >
          <p className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-frost shadow-lg">
            {toast}
          </p>
        </div>
      ) : null}

      {/* "Add to fridge" bar: slides up once something is picked, above the mobile tab bar */}
      <div
        className={`fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 px-3 transition-[transform,opacity] duration-300 ease-out md:bottom-6 ${
          selected.size
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-6 opacity-0"
        }`}
        aria-hidden={selected.size === 0}
      >
        <div className="mx-auto max-w-xl rounded-3xl border border-shelf bg-card/95 p-2 shadow-xl shadow-shade/20 backdrop-blur">
          <div className="flex items-center justify-between px-3 pt-1 pb-2 text-sm">
            <span className="font-semibold" aria-live="polite">
              {error
                ? t.addItems.failed
                : plural(locale, t.addItems.selected, selected.size)}
            </span>
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              tabIndex={selected.size ? 0 : -1}
              className="font-semibold text-ink-soft underline-offset-4 hover:text-ink hover:underline"
            >
              {t.addItems.clear}
            </button>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={addAllToGroceries}
              disabled={adding || selected.size === 0}
              tabIndex={selected.size ? 0 : -1}
              className="inline-flex min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-ink px-3 py-3 text-sm font-bold text-frost transition-transform active:scale-[0.98] disabled:opacity-60"
            >
              <BasketIcon className="size-4 shrink-0" />
              <span className="truncate">
                {adding && target === "groceries"
                  ? t.addItems.adding
                  : t.addItems.toGroceries}
              </span>
            </button>
            <button
              type="button"
              onClick={addAll}
              disabled={adding || selected.size === 0}
              tabIndex={selected.size ? 0 : -1}
              className="inline-flex min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-yolk px-3 py-3 text-sm font-bold text-on-yolk transition-transform active:scale-[0.98] disabled:opacity-60"
            >
              <FridgeIcon className="size-4 shrink-0" />
              <span className="truncate">
                {adding && target === "fridge"
                  ? t.addItems.adding
                  : t.addItems.toFridge}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
