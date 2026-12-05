import { Suspense } from "react";
import { DesktopNav, MobileTabBar } from "@/components/app-nav";
import { Avatar } from "@/components/avatar";
import { Link } from "@/components/link";
import { Wordmark } from "@/components/wordmark";
import { getDictionary } from "@/i18n/server";
import { getCurrentUser } from "@/lib/dal";
import { getGroceryCount } from "@/lib/data";
import { plural } from "@/i18n/format";

export default async function AppLayout({ children }: LayoutProps<"/[lang]">) {
  const { t } = await getDictionary();
  // Streams in after the shell, like the avatar.
  const groceries = (
    <Suspense fallback={null}>
      <GroceryBadge />
    </Suspense>
  );
  const badges = { "/groceries": groceries };
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-shelf/70 bg-frost/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 md:h-16 md:px-6">
          <Wordmark href="/fridge" />
          <DesktopNav badges={badges} />
          <Link
            href="/settings"
            aria-label={t.nav.account}
            className="rounded-full ring-2 ring-card transition-transform active:scale-95"
          >
            <Suspense fallback={<div className="size-9 animate-pulse rounded-full bg-frost-deep" />}>
              <HeaderAvatar />
            </Suspense>
          </Link>
        </div>
      </header>
      <main className="pb-nav mx-auto w-full max-w-6xl flex-1 px-4 pt-5 md:px-6 md:pt-8 md:pb-16">
        {children}
      </main>
      <MobileTabBar badges={badges} />
    </>
  );
}

/** How many groceries are still to buy, as a small count on the Groceries tab. */
async function GroceryBadge() {
  const [{ locale, t }, user] = await Promise.all([getDictionary(), getCurrentUser()]);
  if (!user) return null;
  const count = await getGroceryCount(user.id);
  if (!count) return null;
  return (
    <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-tomato px-1 text-[10px] leading-none font-bold text-white tabular-nums ring-2 ring-card">
      <span aria-hidden>{count > 99 ? "99+" : count}</span>
      <span className="sr-only">{` (${plural(locale, t.groceries.toBuy, count)})`}</span>
    </span>
  );
}

/** Reads the session, so it streams in after the static shell. */
async function HeaderAvatar() {
  const user = await getCurrentUser();
  return <Avatar name={user?.name ?? null} image={user?.image ?? null} size={36} />;
}
