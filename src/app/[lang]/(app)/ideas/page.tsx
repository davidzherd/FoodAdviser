import { Suspense } from "react";
import { FridgeIcon } from "@/components/icons";
import { DotLegend, IngredientDots } from "@/components/ingredient-dots";
import { EmptyState, PageHeader, buttonClass } from "@/components/page-header";
import { Link } from "@/components/link";
import { ImageFallback, SmartImage } from "@/components/smart-image";
import type { Dictionary } from "@/i18n/dictionaries";
import { mealCategory } from "@/i18n/categories";
import { fmt, list, plural } from "@/i18n/format";
import { getDictionary } from "@/i18n/server";
import { findMealIdeas, getPantry, type MealIdea } from "@/lib/data";
import { requireUser } from "@/lib/dal";

export async function generateMetadata() {
  const { t } = await getDictionary();
  return { title: t.meta.ideas };
}

export default async function IdeasPage({
  searchParams,
}: PageProps<"/[lang]/ideas">) {
  const { t } = await getDictionary();
  return (
    <>
      <PageHeader
        title={t.ideas.title}
        lead={t.ideas.lead}
        action={
          <Link href="/fridge" className={buttonClass.ghost}>
            <FridgeIcon className="size-4" />
            {t.ideas.editFridge}
          </Link>
        }
      />
      <Suspense fallback={<IdeasSkeleton />}>
        <Ideas searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Ideas({
  searchParams,
}: Pick<PageProps<"/[lang]/ideas">, "searchParams">) {
  const { locale, t } = await getDictionary();
  const user = await requireUser();
  const { basics } = await searchParams;
  const assumeStaples = basics !== "off";

  const pantry = await getPantry(user.id, locale);
  const picked = pantry.filter((i) => i.picked).map((i) => i.name);
  if (pantry.length === 0) {
    return (
      <EmptyState
        title={t.ideas.emptyTitle}
        action={
          <Link href="/fridge" className={buttonClass.primary}>
            {t.ideas.emptyAction}
          </Link>
        }
      >
        {t.ideas.emptyBody}
      </EmptyState>
    );
  }

  const ideas = await findMealIdeas(user.id, locale, { assumeStaples });
  const groups = [
    {
      id: "ready",
      title: t.ideas.ready,
      hint: t.ideas.readyHint,
      items: ideas.filter((i) => i.missingCount === 0),
    },
    {
      id: "close",
      title: t.ideas.close,
      hint: t.ideas.closeHint,
      items: ideas.filter((i) => i.missingCount > 0 && i.missingCount <= 2),
    },
    {
      id: "shop",
      title: t.ideas.shop,
      hint: t.ideas.shopHint,
      items: ideas.filter((i) => i.missingCount > 2),
    },
  ].filter((g) => g.items.length > 0);

  return (
    <div className="space-y-8">
      <p className="-mt-2 text-ink-soft md:-mt-4">
        {picked.length ? (
          <>
            <span className="font-semibold text-ink">
              {fmt(t.ideas.cookingWith, { list: list(locale, picked) })}
            </span>{" "}
            {t.ideas.restCounts}
          </>
        ) : (
          plural(locale, t.ideas.usingAll, pantry.length)
        )}
      </p>
      <div className="flex flex-col gap-3 rounded-2xl bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <DotLegend />
        <Link
          href={assumeStaples ? "/ideas?basics=off" : "/ideas"}
          replace
          scroll={false}
          className="text-sm font-semibold text-basil-deep underline-offset-4 hover:underline"
        >
          {assumeStaples ? t.ideas.basicsOff : t.ideas.basicsOn}
        </Link>
      </div>

      {groups.length === 0 ? (
        <EmptyState
          title={
            picked.length
              ? fmt(t.ideas.nonePickedTitle, { list: list(locale, picked) })
              : t.ideas.noneTitle
          }
          action={
            <Link href="/fridge" className={buttonClass.ghost}>
              {picked.length ? t.ideas.nonePickedAction : t.ideas.noneAction}
            </Link>
          }
        >
          {picked.length ? t.ideas.nonePickedBody : t.ideas.noneBody}
        </EmptyState>
      ) : (
        groups.map((group) => (
          <section key={group.id} aria-labelledby={`g-${group.id}`}>
            <div className="mb-3 flex items-baseline gap-3">
              <h2
                id={`g-${group.id}`}
                className="font-display text-xl font-bold md:text-2xl"
              >
                {group.title}
              </h2>
              <span className="text-sm text-ink-soft">
                {group.hint} · {group.items.length}
              </span>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {group.items.map((idea) => (
                <li key={idea.id}>
                  <IdeaCard
                    idea={idea}
                    assumeStaples={assumeStaples}
                    t={t}
                    locale={locale}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

function IdeaCard({
  idea,
  assumeStaples,
  t,
  locale,
}: {
  idea: MealIdea;
  assumeStaples: boolean;
  t: Dictionary;
  locale: string;
}) {
  const missing = idea.items
    .filter((i) => !i.have && !(assumeStaples && i.staple))
    .map((i) => i.name);
  const shownMissing = list(locale, missing.slice(0, 3));

  return (
    <Link
      href={`/recipes/${idea.id}`}
      className="group flex h-full gap-3 rounded-2xl border border-transparent bg-card p-2.5 transition-colors hover:border-shelf sm:flex-col sm:p-0 sm:pb-4"
    >
      <div className="relative size-24 shrink-0 overflow-hidden rounded-xl sm:aspect-[4/3] sm:size-auto sm:w-full sm:rounded-b-none">
        {idea.imageUrl ? (
          <SmartImage
            src={idea.imageUrl}
            alt=""
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 96px"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <ImageFallback title={idea.title} className="size-full" />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 py-0.5 sm:px-4">
        <p
          dir="auto"
          className="line-clamp-2 font-display text-[17px] leading-snug font-bold"
        >
          {idea.title}
        </p>
        <p className="truncate text-xs text-ink-soft">
          {[
            idea.isMine ? t.ideas.yourRecipe : null,
            idea.cuisine,
            idea.category ? mealCategory(t, idea.category) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <IngredientDots
          items={idea.items}
          assumeStaples={assumeStaples}
          size="sm"
        />
        <p
          className={`text-sm ${missing.length ? "text-tomato-ink" : "text-basil-deep"}`}
        >
          {missing.length
            ? fmt(t.ideas.need, { list: shownMissing }) +
              (missing.length > 3
                ? ` ${fmt(t.ideas.more, { count: missing.length - 3 })}`
                : "")
            : t.ideas.haveAll}
        </p>
      </div>
    </Link>
  );
}

function IdeasSkeleton() {
  return (
    <div aria-busy className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => (
        <div
          key={i}
          className="flex gap-3 rounded-2xl bg-card p-2.5 sm:flex-col"
        >
          <div className="size-24 animate-pulse rounded-xl bg-frost-deep sm:aspect-[4/3] sm:size-auto sm:w-full" />
          <div className="flex-1 space-y-2 py-1">
            <div className="h-4 w-3/4 animate-pulse rounded bg-frost-deep" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-frost-deep" />
          </div>
        </div>
      ))}
    </div>
  );
}
