import { Suspense } from "react";
import { PlusIcon } from "@/components/icons";
import { Link } from "@/components/link";
import { EmptyState, PageHeader } from "@/components/page-header";
import { buttonClass } from "@/components/styles";
import { getDictionary } from "@/i18n/server";
import { getGroceries } from "@/lib/data";
import { requireUser } from "@/lib/dal";
import { GroceryList } from "./grocery-list";

export async function generateMetadata() {
  const { t } = await getDictionary();
  return { title: t.meta.groceries };
}

export default async function GroceriesPage() {
  const { t } = await getDictionary();
  return (
    <>
      <PageHeader
        title={t.groceries.title}
        lead={t.groceries.lead}
        action={
          <Link
            href="/fridge/add"
            aria-label={t.groceries.findItems}
            title={t.groceries.findItems}
            className="flex size-11 items-center justify-center rounded-full bg-ink text-frost transition-transform hover:bg-ink/85 active:scale-95 md:size-auto md:gap-2 md:px-4 md:py-2.5 md:text-sm md:font-semibold"
          >
            <PlusIcon className="size-5" />
            <span className="hidden md:inline">{t.groceries.findItems}</span>
          </Link>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <Groceries />
      </Suspense>
    </>
  );
}

async function Groceries() {
  const [{ locale, t }, user] = await Promise.all([getDictionary(), requireUser()]);
  const items = await getGroceries(user.id, locale);
  if (items.length === 0) {
    return (
      <EmptyState
        title={t.groceries.emptyTitle}
        action={
          <Link href="/fridge/add" className={buttonClass.primary}>
            {t.groceries.findItems}
          </Link>
        }
      >
        {t.groceries.emptyBody}
      </EmptyState>
    );
  }
  // Next keeps a visited page's state; the key starts the list over when it changed elsewhere.
  const key = items.map((i) => `${i.id}${i.checked ? "*" : ""}`).join(",");
  return <GroceryList key={key} items={items} />;
}

function ListSkeleton() {
  return (
    <div aria-busy className="space-y-2 rounded-2xl bg-card p-4">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-xl bg-frost" />
      ))}
    </div>
  );
}
