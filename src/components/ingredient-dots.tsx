"use client";

import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/client";

type DotItem = { name: string; have: boolean; staple: boolean };

/**
 * One dot per ingredient: filled = in your fridge, soft = kitchen basic you
 * probably have, ring = still need to buy. Ordered so the ratio reads at a glance.
 */
export function IngredientDots({
  items,
  assumeStaples = true,
  size = "md",
}: {
  items: DotItem[];
  assumeStaples?: boolean;
  size?: "sm" | "md";
}) {
  const { t } = useI18n();
  const state = (i: DotItem) =>
    i.have ? "have" : assumeStaples && i.staple ? "basic" : "missing";
  const order = { have: 0, basic: 1, missing: 2 } as const;
  const sorted = [...items].sort((a, b) => order[state(a)] - order[state(b)]);
  const have = items.filter((i) => state(i) === "have").length;
  const missing = items.filter((i) => state(i) === "missing").length;
  const dot = size === "sm" ? "size-2" : "size-2.5";

  return (
    <div
      role="img"
      aria-label={fmt(t.legend.summary, { have, total: items.length, buy: missing })}
      className="flex flex-wrap gap-1"
    >
      {sorted.map((item, i) => {
        const s = state(item);
        return (
          <span
            key={`${item.name}-${i}`}
            title={item.name}
            className={`${dot} rounded-full ${
              s === "have"
                ? "bg-basil"
                : s === "basic"
                  ? "bg-basil/30"
                  : "border-[1.5px] border-tomato bg-card"
            }`}
          />
        );
      })}
    </div>
  );
}

export function DotLegend({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  return (
    <ul className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-soft ${className}`}>
      <li className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-full bg-basil" /> {t.legend.have}
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-full bg-basil/30" /> {t.legend.basic}
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-full border-[1.5px] border-tomato bg-card" /> {t.legend.buy}
      </li>
    </ul>
  );
}
