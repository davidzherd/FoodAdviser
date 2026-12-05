import { Suspense } from "react";
import { PlusIcon } from "@/components/icons";
import { EmptyState, PageHeader, buttonClass } from "@/components/page-header";
import { Link } from "@/components/link";
import { ImageFallback, SmartImage } from "@/components/smart-image";
import { mealCategory } from "@/i18n/categories";
import { getDictionary, getLocale } from "@/i18n/server";
import { getSavedMeals } from "@/lib/data";
import { requireUser } from "@/lib/dal";

export async function generateMetadata() {
  const { t } = await getDictionary();
  return { title: t.meta.cookbook };
}

export default async function CookbookPage() {
  const { t } = await getDictionary();
  return (
    <>
      <PageHeader
        title={t.cookbook.title}
        lead={t.cookbook.lead}
        action={
          <Link href="/recipes/new" className={buttonClass.dark}>
            <PlusIcon className="size-4" />
            <span className="hidden sm:inline">{t.cookbook.newRecipe}</span>
            <span className="sm:hidden">{t.cookbook.new}</span>
          </Link>
        }
      />
      <Suspense fallback={<GridSkeleton />}>
        <SavedMeals />
      </Suspense>
    </>
  );
}

async function SavedMeals() {
  const { t } = await getDictionary();
  const user = await requireUser();
  const meals = await getSavedMeals(user.id, await getLocale());

  if (meals.length === 0) {
    return (
      <EmptyState
        title={t.cookbook.emptyTitle}
        action={
          <Link href="/meals" className={buttonClass.primary}>
            {t.cookbook.emptyAction}
          </Link>
        }
      >
        {t.cookbook.emptyBody}
      </EmptyState>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
      {meals.map((meal) => (
        <li key={meal.savedId}>
          <Link href={`/recipes/${meal.recipeId}`} className="group block">
            <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-card">
              {meal.imageUrl ? (
                <SmartImage
                  src={meal.imageUrl}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              ) : (
                <ImageFallback title={meal.title} className="size-full" />
              )}
              <div className="absolute start-2 top-2 flex flex-wrap gap-1">
                {meal.isMine ? (
                  <span className="rounded-full bg-yolk px-2 py-0.5 text-[11px] font-bold text-on-yolk">
                    {t.cookbook.yourRecipe}
                  </span>
                ) : null}
                {meal.origin === "ai_planner" ? (
                  <span className="rounded-full bg-card/90 px-2 py-0.5 text-[11px] font-bold">
                    {t.cookbook.planner}
                  </span>
                ) : null}
              </div>
            </div>
            <p dir="auto" className="mt-2 line-clamp-2 font-display leading-snug font-bold">
              {meal.title}
            </p>
            <p className="truncate text-xs text-ink-soft">
              {[
                meal.cuisine,
                meal.category ? mealCategory(t, meal.category) : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function GridSkeleton() {
  return (
    <div
      aria-busy
      className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4"
    >
      {Array.from({ length: 8 }, (_, i) => (
        <div
          key={i}
          className="aspect-[4/5] animate-pulse rounded-2xl bg-card"
        />
      ))}
    </div>
  );
}
