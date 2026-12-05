"use client";

import { useState, useTransition } from "react";
import { addMissingToGroceries } from "@/app/actions";
import { BasketIcon, CheckIcon } from "@/components/icons";
import { Link } from "@/components/link";
import { plural } from "@/i18n/format";
import { useI18n } from "@/i18n/client";

/** Puts everything this meal needs that isn't in the fridge on the shopping list. */
export function AddMissingButton({
  recipeId,
  shareToken,
}: {
  recipeId: string;
  shareToken?: string;
}) {
  const { locale, t } = useI18n();
  const [added, setAdded] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  const add = () =>
    startTransition(async () => {
      setFailed(false);
      try {
        setAdded(await addMissingToGroceries(recipeId, shareToken));
      } catch {
        setFailed(true);
      }
    });

  if (added !== null) {
    return (
      <p
        role="status"
        className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl bg-basil-pale/60 px-4 py-3 text-sm font-semibold text-basil-deep"
      >
        <CheckIcon className="size-4 shrink-0" />
        {plural(locale, t.recipe.addedMissing, added)}
        <Link href="/groceries" className="underline underline-offset-4">
          {t.recipe.viewGroceries}
        </Link>
      </p>
    );
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={add}
        disabled={pending}
        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-frost transition-transform hover:bg-ink/85 active:scale-[0.98] disabled:opacity-60"
      >
        <BasketIcon className="size-4 shrink-0" />
        {pending ? t.recipe.addingMissing : t.recipe.addMissing}
      </button>
      {failed ? (
        <p role="alert" className="mt-2 text-sm text-tomato-ink">
          {t.groceries.failed}
        </p>
      ) : null}
    </div>
  );
}
