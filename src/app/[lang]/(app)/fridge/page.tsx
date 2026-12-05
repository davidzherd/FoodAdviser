import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { getPantry } from "@/lib/data";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/dal";
import { FridgeView } from "./fridge-view";

export async function generateMetadata() {
  const { t } = await getDictionary();
  return { title: t.meta.fridge };
}

export default async function FridgePage() {
  const { t } = await getDictionary();
  return (
    <>
      <PageHeader title={t.fridge.title} lead={t.fridge.lead} />
      <Suspense fallback={<FridgeSkeleton />}>
        <FridgeContent />
      </Suspense>
    </>
  );
}

async function FridgeContent() {
  const [{ locale }, user] = await Promise.all([getDictionary(), requireUser()]);
  const pantry = await getPantry(user.id, locale);
  // Next keeps a visited page's state when you come back to it. The key starts the view
  // over when the fridge changed elsewhere (e.g. items added on the "Add" page).
  const key = pantry.map((i) => `${i.id}${i.picked ? "*" : ""}`).join(",");
  return <FridgeView key={key} items={pantry} />;
}

function FridgeSkeleton() {
  return (
    <div aria-busy className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} className="aspect-square animate-pulse rounded-2xl bg-card" />
      ))}
    </div>
  );
}
