"use client";

import { useState, useTransition } from "react";
import {
  clearGroceries,
  finishCheckedGroceries,
  removeGrocery,
  setGroceryAmount,
  setGroceryChecked,
} from "@/app/actions";
import { CheckIcon, FridgeIcon, TrashIcon, XIcon } from "@/components/icons";
import { ConfirmDrawer, SelectField } from "@/components/pickers";
import { fmt, plural } from "@/i18n/format";
import { useI18n } from "@/i18n/client";
import type { GroceryItem } from "@/lib/data";
import { GROCERY_UNITS, type GroceryUnit } from "@/lib/grocery-units";
import { ItemImage } from "../fridge/item-image";

/** The shopping list. Ticks and removals show at once and save in the background. */
export function GroceryList({ items: initialItems }: { items: GroceryItem[] }) {
  const { locale, t } = useI18n();
  const [items, setItems] = useState(initialItems);
  const [error, setError] = useState(false);
  const [finishing, startFinishing] = useTransition();
  const [confirmClear, setConfirmClear] = useState(false);

  const toBuy = items.filter((i) => !i.checked);
  const inBasket = items.filter((i) => i.checked);

  // Apply locally, save, and put it back if the save fails.
  const change = (next: GroceryItem[], save: () => Promise<void>) => {
    const before = items;
    setItems(next);
    setError(false);
    save().catch(() => {
      setItems(before);
      setError(true);
    });
  };

  const toggle = (item: GroceryItem) =>
    change(
      items.map((i) => (i.id === item.id ? { ...i, checked: !i.checked } : i)),
      () => setGroceryChecked(item.id, !item.checked),
    );

  const remove = (item: GroceryItem) =>
    change(
      items.filter((i) => i.id !== item.id),
      () => removeGrocery(item.id),
    );

  const setAmount = (item: GroceryItem, quantity: number | null, unit: GroceryUnit) => {
    if (quantity === item.quantity && unit === item.unit) return;
    change(
      items.map((i) => (i.id === item.id ? { ...i, quantity, unit } : i)),
      () => setGroceryAmount(item.id, quantity, unit),
    );
  };

  const finish = (toFridge: boolean) =>
    startFinishing(async () => {
      try {
        await finishCheckedGroceries(toFridge);
        setItems((list) => list.filter((i) => !i.checked));
      } catch {
        setError(true);
      }
    });

  const clearAll = () => change([], clearGroceries);

  const row = (item: GroceryItem) => (
    <li key={item.id} className="flex items-center gap-3 py-2.5">
      <button
        type="button"
        role="checkbox"
        aria-checked={item.checked}
        aria-label={item.name}
        onClick={() => toggle(item)}
        className="group flex shrink-0 items-center gap-3"
      >
        <span
          aria-hidden
          className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 transition-[background-color,border-color,transform] group-active:scale-90 ${
            item.checked
              ? "border-basil bg-basil text-on-basil"
              : "border-shelf bg-card group-hover:border-basil"
          }`}
        >
          {item.checked ? <CheckIcon className="size-4" /> : null}
        </span>
        <span className={`transition-opacity ${item.checked ? "opacity-50" : ""}`}>
          <ItemImage item={item} small />
        </span>
      </button>
      {/* Name, then the amount: under it on phones, beside it on wider screens */}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
        <span
          onClick={() => toggle(item)}
          className={`min-w-0 flex-1 cursor-pointer truncate font-medium transition-colors ${
            item.checked ? "text-ink-soft line-through" : ""
          }`}
        >
          {item.name}
        </span>
        <AmountField
          item={item}
          onSave={(quantity, unit) => setAmount(item, quantity, unit)}
        />
      </div>
      <button
        type="button"
        onClick={() => remove(item)}
        aria-label={fmt(t.groceries.remove, { name: item.name })}
        title={fmt(t.groceries.remove, { name: item.name })}
        className="flex size-9 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-tomato-pale hover:text-tomato-ink"
      >
        <XIcon className="size-4" />
      </button>
    </li>
  );

  return (
    <div className={inBasket.length ? "pb-28 md:pb-32" : ""}>
      {error ? (
        <p role="alert" className="mb-3 text-sm font-semibold text-tomato-ink">
          {t.groceries.failed}
        </p>
      ) : null}

      <div className="-mt-2 mb-2 flex justify-end">
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setConfirmClear(true)}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-tomato-ink transition-colors hover:bg-tomato-pale"
        >
          <TrashIcon className="size-4" />
          {t.groceries.clearList}
        </button>
      </div>
      <ConfirmDrawer
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title={t.groceries.clearListTitle}
        description={plural(locale, t.groceries.clearListBody, items.length)}
        icon={<TrashIcon className="size-6 text-tomato-ink" />}
        confirmLabel={t.groceries.clearList}
        confirmIcon={<TrashIcon />}
        onConfirm={clearAll}
      />

      {toBuy.length ? (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-ink-soft">
            {plural(locale, t.groceries.toBuy, toBuy.length)}
          </h2>
          <ul className="divide-y divide-shelf/70 rounded-2xl bg-card px-4">
            {toBuy.map(row)}
          </ul>
        </section>
      ) : null}

      {inBasket.length ? (
        <section className={toBuy.length ? "mt-6" : ""}>
          <h2 className="mb-2 text-sm font-semibold text-ink-soft">
            {t.groceries.inBasket}
          </h2>
          <ul className="divide-y divide-shelf/70 rounded-2xl bg-card/60 px-4">
            {inBasket.map(row)}
          </ul>
        </section>
      ) : null}

      {/* Once something is in the basket: put it in the fridge, or just clear it */}
      {inBasket.length ? (
        <div className="fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 px-3 md:bottom-6">
          <div className="mx-auto flex max-w-xl items-center gap-2 rounded-full border border-shelf bg-card/95 p-2 shadow-xl shadow-shade/20 backdrop-blur">
            <button
              type="button"
              onClick={() => finish(false)}
              disabled={finishing}
              className="shrink-0 rounded-full px-4 py-2.5 text-sm font-semibold text-ink-soft hover:bg-frost hover:text-ink disabled:opacity-60"
            >
              {t.groceries.clearChecked}
            </button>
            <button
              type="button"
              onClick={() => finish(true)}
              disabled={finishing}
              className="inline-flex min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-yolk px-4 py-3 text-sm font-bold text-on-yolk transition-transform active:scale-[0.98] disabled:opacity-60"
            >
              <FridgeIcon className="size-4 shrink-0" />
              <span className="truncate">
                {finishing ? t.groceries.working : t.groceries.toFridge}
              </span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** "1,5" or "1.5" -> 1.5. Empty or not a positive number -> null. */
function parseQuantity(text: string): number | null {
  const n = Number(text.trim().replace(",", "."));
  return text.trim() && Number.isFinite(n) && n > 0 ? Math.min(n, 100000) : null;
}

/** Quantity and unit: "100" + grams, or "4" + unit (4 tomatoes). Saves when the field is left. */
function AmountField({
  item,
  onSave,
}: {
  item: GroceryItem;
  onSave: (quantity: number | null, unit: GroceryUnit) => void;
}) {
  const { t } = useI18n();
  const [text, setText] = useState(item.quantity?.toString() ?? "");
  const control =
    "h-9 rounded-xl border border-shelf bg-frost text-sm focus:border-basil focus:outline-none";
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      <input
        type="text"
        inputMode="decimal"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          const quantity = parseQuantity(text);
          setText(quantity?.toString() ?? "");
          onSave(quantity, item.unit);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        placeholder={t.groceries.amountPlaceholder}
        aria-label={fmt(t.groceries.amountFor, { name: item.name })}
        className={`${control} w-16 px-2.5 text-center tabular-nums placeholder:text-ink-soft/60`}
      />
      <label htmlFor={`unit-${item.id}`} className="sr-only">
        {fmt(t.groceries.unitFor, { name: item.name })}
      </label>
      <SelectField<GroceryUnit>
        id={`unit-${item.id}`}
        label={fmt(t.groceries.unitFor, { name: item.name })}
        title={item.name}
        options={GROCERY_UNITS.map((u) => ({
          value: u,
          label: t.groceries.unitNames[u],
          short: t.groceries.units[u],
        }))}
        value={item.unit}
        onChange={(unit) => onSave(parseQuantity(text), unit)}
        className={`${control} w-28 px-2.5`}
      />
    </span>
  );
}
