import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { getDictionary, getLocale } from "@/i18n/server";
import { requireUser } from "@/lib/dal";
import { getIngredientCatalog, getRecipeForEdit } from "@/lib/data";
import { RecipeForm } from "../../recipe-form";

export async function generateMetadata() {
  const { t } = await getDictionary();
  return { title: t.meta.editRecipe };
}

export default async function EditRecipePage({ params }: PageProps<"/[lang]/recipes/[id]/edit">) {
  const { t } = await getDictionary();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t.form.editTitle} />
      <Suspense fallback={<div aria-busy className="h-96 animate-pulse rounded-3xl bg-card" />}>
        <Form params={params} />
      </Suspense>
    </div>
  );
}

async function Form({ params }: Pick<PageProps<"/[lang]/recipes/[id]/edit">, "params">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [user, locale] = await Promise.all([requireUser(), getLocale()]);
  // Only the author can edit; everyone else gets "not found".
  const [recipe, catalog] = await Promise.all([
    getRecipeForEdit(id, user.id, locale),
    getIngredientCatalog(user.id, locale),
  ]);
  if (!recipe) notFound();
  return (
    <RecipeForm
      initial={recipe}
      catalog={catalog.map(({ id, name, imageUrl }) => ({ id, name, imageUrl }))}
    />
  );
}
