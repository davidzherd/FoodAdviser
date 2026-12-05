import { Suspense } from "react";
import { getIngredientCatalog, getPantry } from "@/lib/data";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/dal";
import { AddItems } from "./add-items";

export async function generateMetadata() {
  const { t } = await getDictionary();
  return { title: t.addItems.title };
}

export default function AddToFridgePage() {
  return (
    <Suspense fallback={<AddSkeleton />}>
      <AddContent />
    </Suspense>
  );
}

async function AddContent() {
  const [{ locale }, user] = await Promise.all([getDictionary(), requireUser()]);
  const [catalog, pantry] = await Promise.all([
    getIngredientCatalog(user.id, locale),
    getPantry(user.id, locale),
  ]);
  const inFridge = pantry.map((i) => i.id);
  // Start over (no leftover picks) when the fridge changed since the last visit.
  return <AddItems key={inFridge.join(",")} catalog={catalog} inFridge={inFridge} />;
}

function AddSkeleton() {
  return (
    <div aria-busy className="space-y-4">
      <div className="h-10 w-2/3 animate-pulse rounded-2xl bg-card" />
      <div className="h-12 animate-pulse rounded-2xl bg-card" />
      <div className="flex gap-2.5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-24 w-24 animate-pulse rounded-2xl bg-card" />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {Array.from({ length: 18 }, (_, i) => (
          <div key={i} className="aspect-square animate-pulse rounded-2xl bg-card" />
        ))}
      </div>
    </div>
  );
}
