import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { GlobeIcon, LockIcon, PlayIcon } from "@/components/icons";
import { DotLegend } from "@/components/ingredient-dots";
import { ImageFallback, SmartImage } from "@/components/smart-image";
import { mealCategory } from "@/i18n/categories";
import { fmt, list } from "@/i18n/format";
import { getDictionary } from "@/i18n/server";
import { getRecipeForUser } from "@/lib/data";
import { requireUser } from "@/lib/dal";
import { SHARE_TOKEN } from "@/lib/recipe-access";
import { SaveMealButton } from "@/components/save-meal-button";
import { AddMissingButton } from "./add-missing-button";
import {
  DeleteRecipeButton,
  EditRecipeLink,
  RecipePhotoButton,
  ShareRecipeButton,
} from "./recipe-actions";

type Props = PageProps<"/[lang]/recipes/[id]">;

export default function RecipePage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<RecipeSkeleton />}>
      <Recipe params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Recipe({
  params,
  searchParams,
}: Pick<Props, "params" | "searchParams">) {
  const { locale, t } = await getDictionary();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  // ?share=… from a share link lets this user see someone else's private recipe.
  const shareToken =
    typeof query.share === "string" && SHARE_TOKEN.test(query.share)
      ? query.share
      : undefined;
  const user = await requireUser();
  const data = await getRecipeForUser(id, user.id, locale, shareToken);
  if (!data) notFound();

  const { recipe, items, isSaved, isMine, author } = data;
  const authorName = author?.name || t.recipe.someone;
  const canShare = isMine || recipe.ownerId === null || recipe.isPublic;
  const missing = items.filter((i) => !i.have && !i.isStaple);
  const haveCount = items.filter((i) => i.have).length;
  const meta = [
    recipe.cuisine,
    recipe.category ? mealCategory(t, recipe.category) : null,
    recipe.servings ? fmt(t.recipe.serves, { count: recipe.servings }) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className="-mt-5 md:mt-0">
      {/* Hero: full-bleed on phones, contained on larger screens */}
      <div className="grid gap-5 md:grid-cols-[1fr_1.1fr] md:items-end md:gap-10">
        <div className="relative -mx-4 aspect-[4/3] overflow-hidden md:mx-0 md:rounded-3xl">
          {recipe.imageUrl ? (
            <SmartImage
              src={recipe.imageUrl}
              alt={recipe.title}
              fill
              priority
              sizes="(min-width: 768px) 45vw, 100vw"
              className="object-cover"
            />
          ) : (
            <ImageFallback
              title={recipe.title}
              className="size-full text-7xl"
            />
          )}
          {isMine ? (
            <RecipePhotoButton
              recipeId={recipe.id}
              title={recipe.title}
              hasPhoto={!!recipe.imageUrl}
            />
          ) : null}
        </div>
        <header>
          {isMine ? (
            <div className="mb-3 flex flex-wrap gap-1.5">
              <span className="rounded-full bg-yolk px-3 py-1 text-xs font-bold text-on-yolk">
                {t.recipe.yourRecipe}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-card px-3 py-1 text-xs font-bold text-ink-soft">
                {recipe.isPublic ? (
                  <GlobeIcon className="size-3.5" />
                ) : (
                  <LockIcon className="size-3.5" />
                )}
                {recipe.isPublic ? t.recipe.public : t.recipe.private}
              </span>
            </div>
          ) : author ? (
            <p className="mb-3 text-sm font-semibold text-basil-deep">
              {fmt(recipe.isPublic ? t.recipe.by : t.recipe.sharedBy, {
                name: authorName,
              })}
            </p>
          ) : null}
          <h1 className="font-display text-4xl leading-[0.95] font-extrabold tracking-tight text-balance md:text-6xl">
            {recipe.title}
          </h1>
          {meta ? <p className="mt-3 text-ink-soft">{meta}</p> : null}
          {recipe.description ? (
            <p className="mt-3 max-w-prose">{recipe.description}</p>
          ) : null}
          {author && !isSaved ? (
            <p className="mt-4 max-w-prose rounded-2xl bg-basil-pale/50 px-4 py-3 text-sm">
              {fmt(t.recipe.sharedNote, { name: authorName })}
            </p>
          ) : null}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <SaveMealButton
              recipeId={recipe.id}
              saved={isSaved}
              shareToken={shareToken}
            />
            {isMine ? <EditRecipeLink recipeId={recipe.id} /> : null}
            {canShare ? (
              <ShareRecipeButton
                recipeId={recipe.id}
                title={recipe.title}
                owner={
                  isMine
                    ? {
                        isPublic: recipe.isPublic,
                        shareToken: recipe.shareToken,
                      }
                    : undefined
                }
              />
            ) : null}
            {recipe.videoUrl ? (
              <a
                href={recipe.videoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-shelf bg-card px-4 py-2.5 text-sm font-semibold hover:border-ink/30"
              >
                <PlayIcon className="size-4" /> {t.recipe.watchVideo}
              </a>
            ) : null}
            {isMine ? (
              <DeleteRecipeButton recipeId={recipe.id} title={recipe.title} />
            ) : null}
          </div>
        </header>
      </div>

      <div className="mt-8 grid gap-8 md:mt-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] md:gap-12">
        {/* Ingredients */}
        <section
          aria-labelledby="ingredients"
          className="md:sticky md:top-24 md:self-start"
        >
          <h2 id="ingredients" className="font-display text-2xl font-bold">
            {t.recipe.ingredients}
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            {fmt(t.recipe.haveOf, { have: haveCount, total: items.length })}{" "}
            {missing.length
              ? fmt(t.recipe.toBuy, {
                  list: list(
                    locale,
                    missing.map((m) => m.name.toLowerCase()),
                  ),
                })
              : t.recipe.nothingToBuy}
          </p>
          {missing.length ? (
            <AddMissingButton recipeId={recipe.id} shareToken={shareToken} />
          ) : null}
          <ul className="mt-4 divide-y divide-shelf/70 rounded-2xl bg-card px-4">
            {items.map((item) => {
              const state = item.have
                ? "have"
                : item.isStaple
                  ? "basic"
                  : "missing";
              return (
                <li key={item.id} className="flex items-center gap-3 py-3">
                  <span
                    aria-hidden
                    className={`size-2.5 shrink-0 rounded-full ${
                      state === "have"
                        ? "bg-basil"
                        : state === "basic"
                          ? "bg-basil/30"
                          : "border-[1.5px] border-tomato"
                    }`}
                  />
                  <span
                    className={`flex-1 ${state === "missing" ? "text-tomato-ink" : ""}`}
                  >
                    {item.name}
                    <span className="sr-only">
                      {` (${state === "have" ? t.recipe.stateHave : state === "basic" ? t.recipe.stateBasic : t.recipe.stateBuy})`}
                    </span>
                  </span>
                  {item.measure ? (
                    <span
                      dir="auto"
                      className="font-mono text-xs text-ink-soft"
                    >
                      {item.measure}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <DotLegend className="mt-3" />
        </section>

        {/* Method */}
        <section aria-labelledby="method">
          <h2 id="method" className="font-display text-2xl font-bold">
            {t.recipe.method}
          </h2>
          {recipe.steps.length ? (
            <ol className="mt-4 space-y-5">
              {recipe.steps.map((step, i) => (
                <li key={i} className="flex gap-4">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-sm font-medium text-frost">
                    {i + 1}
                  </span>
                  <p className="pt-1 leading-relaxed">{step}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 text-ink-soft">{t.recipe.noSteps}</p>
          )}
          {recipe.sourceUrl ? (
            <p className="mt-6 text-sm text-ink-soft">
              {t.recipe.original}{" "}
              <a
                href={recipe.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                {new URL(recipe.sourceUrl).hostname.replace(/^www\./, "")}
              </a>
            </p>
          ) : null}
        </section>
      </div>
    </article>
  );
}

function RecipeSkeleton() {
  return (
    <div aria-busy className="grid gap-5 md:grid-cols-[1fr_1.1fr] md:gap-10">
      <div className="-mx-4 -mt-5 aspect-[4/3] animate-pulse bg-frost-deep md:mx-0 md:mt-0 md:rounded-3xl" />
      <div className="space-y-3 md:self-end">
        <div className="h-10 w-4/5 animate-pulse rounded-xl bg-frost-deep" />
        <div className="h-4 w-1/3 animate-pulse rounded bg-frost-deep" />
      </div>
    </div>
  );
}
