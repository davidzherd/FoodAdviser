"use client";

import { useRouter } from "next/navigation";
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { setPantry } from "@/app/actions";
import { Link, useLocalHref } from "@/components/link";
import {
  ArrowRightIcon,
  CheckIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
  XIcon,
} from "@/components/icons";
import { fmt, plural } from "@/i18n/format";
import { useI18n } from "@/i18n/client";
import type { PantryItem } from "@/lib/data";
import { ItemImage } from "./item-image";

const SAVE_DELAY = 700;
/** Above this many items the fridge gets a search field. */
const SEARCH_FROM = 12;

/**
 * What's in the fridge. Tap an item to cook with it, the bin to take it out, and +
 * to add more on the "Add to fridge" page.
 */
export function FridgeView({ items: initialItems }: { items: PantryItem[] }) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const localHref = useLocalHref();
  const [items, setItems] = useState(initialItems);
  const [picked, setPicked] = useState(
    () => new Set(initialItems.filter((i) => i.picked).map((i) => i.id)),
  );
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const [navigating, startNavigation] = useTransition();

  // Debounced save of the whole fridge.
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ ids: initialItems.map((i) => i.id), picked });
  const dirty = useRef(false);

  const save = async () => {
    if (pending.current) clearTimeout(pending.current);
    pending.current = null;
    if (!dirty.current) return;
    dirty.current = false;
    setStatus("saving");
    try {
      await setPantry(latest.current.ids, [...latest.current.picked]);
      setStatus("saved");
    } catch {
      dirty.current = true;
      setStatus("error");
    }
  };

  useEffect(() => {
    // Flush unsaved changes if the user leaves the page.
    return () => {
      if (dirty.current)
        void setPantry(latest.current.ids, [...latest.current.picked]);
    };
  }, []);

  const update = (nextItems: PantryItem[], nextPicked: Set<number>) => {
    const ids = nextItems.map((i) => i.id);
    // Only fridge items can be picked.
    const keep = new Set([...nextPicked].filter((id) => ids.includes(id)));
    setItems(nextItems);
    setPicked(keep);
    latest.current = { ids, picked: keep };
    dirty.current = true;
    setStatus("idle");
    if (pending.current) clearTimeout(pending.current);
    pending.current = setTimeout(save, SAVE_DELAY);
  };

  const togglePick = (id: number) => {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    update(items, next);
  };

  const remove = (id: number) =>
    update(
      items.filter((i) => i.id !== id),
      picked,
    );

  const visible = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return q ? items.filter((i) => i.name.toLowerCase().includes(q)) : items;
  }, [items, deferredQuery]);

  const count = items.length;
  const pickedCount = picked.size;

  const goToIdeas = () =>
    startNavigation(async () => {
      await save();
      router.push(localHref("/ideas"));
    });

  const goToAdd = () =>
    startNavigation(async () => {
      await save();
      router.push(localHref("/fridge/add"));
    });

  return (
    <div className="pb-28 md:pb-32">
      {count === 0 ? (
        <div className="rounded-3xl border border-dashed border-shelf bg-card/60 px-6 py-12 text-center">
          <p className="font-display text-xl font-bold">{t.fridge.emptyTitle}</p>
          <p className="mx-auto mt-2 max-w-sm text-ink-soft">
            {t.fridge.emptyBody}
          </p>
          <Link
            href="/fridge/add"
            aria-label={t.fridge.addItems}
            className="mx-auto mt-6 flex size-16 items-center justify-center rounded-full bg-yolk text-on-yolk shadow-lg shadow-shade/20 transition-transform hover:scale-105 active:scale-95"
          >
            <PlusIcon className="size-8" />
          </Link>
        </div>
      ) : (
        <>
          {count > SEARCH_FROM ? (
            <label className="relative mb-3 block">
              <span className="sr-only">{t.fridge.search}</span>
              <SearchIcon className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-ink-soft" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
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
          ) : null}

          <div className="mt-1 mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
            <p className="text-ink-soft">
              {pickedCount
                ? plural(locale, t.fridge.pickedHint, pickedCount)
                : t.fridge.pickHint}
            </p>
            {pickedCount ? (
              <button
                type="button"
                onClick={() => update(items, new Set())}
                className="font-semibold text-basil-deep underline-offset-4 hover:underline"
              >
                {t.fridge.clearPicks}
              </button>
            ) : null}
          </div>

          {visible.length === 0 ? (
            <p className="mt-10 text-center text-ink-soft">
              {fmt(t.fridge.noMatch, { query })}
            </p>
          ) : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:gap-3 lg:grid-cols-6">
              {visible.map((item) => {
                const isPicked = picked.has(item.id);
                return (
                  <li key={item.id} className="relative">
                    {/* Tap the item to pick it for the meal search; the circle shows it. */}
                    <button
                      type="button"
                      aria-pressed={isPicked}
                      aria-label={fmt(t.fridge.pickFor, { name: item.name })}
                      onClick={() => togglePick(item.id)}
                      className={`relative flex h-full w-full flex-col items-center gap-1.5 rounded-2xl border-2 px-2 pt-3 pb-2.5 text-center transition-[border-color,background-color,transform] active:scale-[0.97] ${
                        isPicked
                          ? "border-basil bg-basil-pale/60"
                          : "border-transparent bg-card hover:border-shelf"
                      }`}
                    >
                      <span
                        aria-hidden
                        className={`absolute end-1.5 top-1.5 flex size-5 items-center justify-center rounded-full transition-colors ${
                          isPicked
                            ? "bg-basil text-on-basil"
                            : "border-2 border-shelf bg-card"
                        }`}
                      >
                        {isPicked ? <CheckIcon className="size-3" /> : null}
                      </span>
                      <ItemImage item={item} />
                      <span className="line-clamp-2 text-[13px] leading-tight font-medium">
                        {item.name}
                      </span>
                    </button>
                    {/* A sibling, not inside the tile: a button can't hold another button. */}
                    <button
                      type="button"
                      onClick={() => remove(item.id)}
                      aria-label={fmt(t.fridge.remove, { name: item.name })}
                      title={fmt(t.fridge.remove, { name: item.name })}
                      className="absolute start-1 top-1 flex size-9 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-tomato-pale hover:text-tomato-ink"
                    >
                      <TrashIcon className="size-5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {/* Fridge tray — sits above the mobile tab bar */}
      <div className="fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 px-3 md:bottom-6">
        <div className="mx-auto flex max-w-xl items-center gap-3 rounded-full border border-shelf bg-card/95 py-2 ps-2 pe-2 text-ink shadow-xl shadow-shade/20 backdrop-blur">
          <button
            type="button"
            onClick={goToAdd}
            disabled={navigating}
            aria-label={t.fridge.addItems}
            title={t.fridge.addItems}
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-frost transition-transform hover:bg-ink/85 active:scale-90"
          >
            <PlusIcon className="size-6" />
          </button>
          <div className="min-w-0 flex-1 text-sm">
            <span className="font-semibold">
              {plural(locale, t.fridge.items, count)}
            </span>
            {pickedCount ? (
              <span className="font-semibold text-basil-deep">
                {` · ${plural(locale, t.fridge.pickedCount, pickedCount)}`}
              </span>
            ) : null}
            <span className="text-ink-soft" aria-live="polite">
              {status === "saving"
                ? ` · ${t.fridge.saving}`
                : status === "saved"
                  ? ` · ${t.fridge.saved}`
                  : status === "error"
                    ? ` · ${t.fridge.notSaved}`
                    : ""}
            </span>
          </div>
          <button
            type="button"
            onClick={goToIdeas}
            disabled={count === 0 || navigating}
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-yolk px-4 py-2.5 text-sm font-bold text-on-yolk transition-opacity disabled:opacity-50"
          >
            {t.fridge.findMeals}
            <ArrowRightIcon className="size-4 rtl:-scale-x-100" />
          </button>
        </div>
      </div>
    </div>
  );
}
