import { Suspense } from "react";
import { EmptyState, PageHeader, buttonClass } from "@/components/page-header";
import { Link } from "@/components/link";
import { SaveMealButton } from "@/components/save-meal-button";
import { ImageFallback, SmartImage } from "@/components/smart-image";
import type { Dictionary } from "@/i18n/dictionaries";
import { mealCategory } from "@/i18n/categories";
import { fmt, plural } from "@/i18n/format";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/dal";
import { browseMeals, getBrowseCategories, type BrowseMeal } from "@/lib/data";
import { MealFilters, type FilterChip } from "./meal-filters";

const PAGE = 48;
const COMMUNITY = "community";

export async function generateMetadata() {
  const { t } = await getDictionary();
  return { title: t.meta.browse };
}

type Props = PageProps<"/[lang]/meals">;

export default async function MealsPage({ searchParams }: Props) {
  const { t } = await getDictionary();
  return (
    <>
      <PageHeader title={t.browse.title} lead={t.browse.lead} />
      <Suspense fallback={<GridSkeleton />}>
        <Browse searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Browse({ searchParams }: Pick<Props, "searchParams">) {
  const { locale, t } = await getDictionary();
  const params = await searchParams;
  const text = (key: string) =>
    typeof params[key] === "string" ? (params[key] as string) : "";
  const query = text("q").trim().slice(0, 60);
  const filter = text("c");
  const limit = Math.min(Math.max(Number(text("n")) || PAGE, PAGE), PAGE * 20);

  const user = await requireUser();
  const [categories, { items, total }] = await Promise.all([
    getBrowseCategories(),
    browseMeals(user.id, locale, {
      query: query || undefined,
      community: filter === COMMUNITY,
      category: filter && filter !== COMMUNITY ? filter : undefined,
      limit,
    }),
  ]);

  const chips: FilterChip[] = [
    { value: "", label: t.browse.all },
    { value: COMMUNITY, label: t.browse.community },
    ...categories
      .map((c) => ({ value: c, label: mealCategory(t, c) }))
      .sort((a, b) => a.label.localeCompare(b.label, locale)),
  ];

  const more = new URLSearchParams();
  if (query) more.set("q", query);
  if (filter) more.set("c", filter);
  more.set("n", String(limit + PAGE));

  return (
    <div className="space-y-4">
      <MealFilters query={query} active={filter} chips={chips} />

      {items.length === 0 ? (
        <EmptyState
          title={
            query
              ? fmt(t.browse.noneTitle, { query })
              : t.browse.noneFilterTitle
          }
          action={
            <Link href="/meals" className={buttonClass.ghost}>
              {t.browse.showAll}
            </Link>
          }
        >
          {t.browse.noneBody}
        </EmptyState>
      ) : (
        <>
          <p aria-live="polite" className="text-sm text-ink-soft">
            {plural(locale, t.browse.count, total)}
          </p>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
            {items.map((meal) => (
              <li key={meal.id}>
                <MealCard meal={meal} t={t} />
              </li>
            ))}
          </ul>
          {items.length < total ? (
            <div className="flex justify-center pt-2">
              <Link
                href={`/meals?${more}`}
                replace
                scroll={false}
                className={buttonClass.ghost}
              >
                {t.browse.showMore}
              </Link>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function MealCard({ meal, t }: { meal: BrowseMeal; t: Dictionary }) {
  const byline =
    meal.author === null
      ? null
      : meal.isMine
        ? t.browse.yours
        : fmt(t.recipe.by, { name: meal.author || t.recipe.someone });
  return (
    <div className="relative">
      <Link href={`/recipes/${meal.id}`} className="group block">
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
          {byline ? (
            <span className="absolute start-2 top-2 max-w-[calc(100%-3.5rem)] truncate rounded-full bg-yolk px-2 py-0.5 text-[11px] font-bold text-on-yolk">
              {byline}
            </span>
          ) : null}
        </div>
        <p dir="auto" className="mt-2 line-clamp-2 font-display leading-snug font-bold">
          {meal.title}
        </p>
        <p className="truncate text-xs text-ink-soft">
          {[meal.cuisine, meal.category ? mealCategory(t, meal.category) : null]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </Link>
      {/* Outside the link: a button can't sit inside one. */}
      <SaveMealButton
        recipeId={meal.id}
        saved={meal.isSaved}
        title={meal.title}
        variant="overlay"
        className="absolute end-2 top-2"
      />
    </div>
  );
}

function GridSkeleton() {
  return (
    <div aria-busy className="space-y-4">
      <div className="h-12 animate-pulse rounded-full bg-card" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i}>
            <div className="aspect-[4/5] animate-pulse rounded-2xl bg-card" />
            <div className="mt-2 h-4 w-3/4 animate-pulse rounded bg-card" />
          </div>
        ))}
      </div>
    </div>
  );
}
