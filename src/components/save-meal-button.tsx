"use client";

import { useOptimistic, useTransition } from "react";
import { toggleSavedMeal } from "@/app/actions";
import { useI18n } from "@/i18n/client";
import { BookmarkIcon } from "./icons";

const variants = {
  /** Beside other round buttons on the recipe page. */
  plain:
    "size-11 border border-shelf bg-card hover:border-ink/30 aria-pressed:border-basil/40 aria-pressed:text-basil-deep",
  /** Floating on a photo in a grid of meals. */
  overlay:
    "size-10 bg-card/90 shadow-md shadow-shade/15 backdrop-blur aria-pressed:text-basil-deep",
};

/**
 * Bookmark that saves the meal to the cookbook; filled once saved. `shareToken`: the
 * recipe was opened from a share link, which allows saving it.
 */
export function SaveMealButton({
  recipeId,
  saved,
  shareToken,
  title,
  variant = "plain",
  className = "",
}: {
  recipeId: string;
  saved: boolean;
  shareToken?: string;
  /** Meal name, so a list of these buttons can be told apart by screen readers. */
  title?: string;
  variant?: keyof typeof variants;
  className?: string;
}) {
  const { t } = useI18n();
  const [optimistic, setOptimistic] = useOptimistic(saved);
  const [, startTransition] = useTransition();
  const label = title ? `${t.recipe.save}: ${title}` : t.recipe.save;

  return (
    <button
      type="button"
      aria-pressed={optimistic}
      aria-label={label}
      title={optimistic ? t.recipe.saved : t.recipe.save}
      onClick={() =>
        startTransition(async () => {
          setOptimistic(!optimistic);
          await toggleSavedMeal(recipeId, !optimistic, shareToken);
        })
      }
      className={`inline-flex items-center justify-center rounded-full text-ink transition-[colors,transform] active:scale-95 ${variants[variant]} ${className}`}
    >
      <BookmarkIcon filled={optimistic} className="size-5" />
    </button>
  );
}
