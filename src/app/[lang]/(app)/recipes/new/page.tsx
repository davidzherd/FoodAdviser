import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { getIngredientCatalog } from "@/lib/data";
import { getDictionary, getLocale } from "@/i18n/server";
import { requireUser } from "@/lib/dal";
import { RecipeForm } from "../recipe-form";

export async function generateMetadata() {
  const { t } = await getDictionary();
  return { title: t.meta.newRecipe };
}

export default async function NewRecipePage() {
  const { t } = await getDictionary();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t.form.title} lead={t.form.lead} />
      <Suspense fallback={<div aria-busy className="h-96 animate-pulse rounded-3xl bg-card" />}>
        <Form />
      </Suspense>
    </div>
  );
}

async function Form() {
  const user = await requireUser();
  const catalog = await getIngredientCatalog(user.id, await getLocale());
  return (
    <RecipeForm catalog={catalog.map(({ id, name, imageUrl }) => ({ id, name, imageUrl }))} />
  );
}
