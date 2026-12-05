"use client";

import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { stripLocale } from "@/i18n/config";
import { useI18n } from "@/i18n/client";
import { BasketIcon, BookIcon, FridgeIcon, SparkPanIcon } from "./icons";
import { Link } from "./link";

const ITEMS = [
  { href: "/fridge", key: "fridge", Icon: FridgeIcon, desktop: true },
  { href: "/meals", key: "meals", Icon: SparkPanIcon, desktop: true },
  { href: "/cookbook", key: "cookbook", Icon: BookIcon, desktop: true },
  { href: "/groceries", key: "groceries", Icon: BasketIcon, desktop: true },
  // Settings sits behind the avatar in the header, on every screen size.
] as const;

type IsActive = (href: string) => boolean;
/** Something to show on a tab, by href: the Groceries count. Rendered on the server. */
type Badges = Partial<Record<string, ReactNode>>;
const none: IsActive = () => false;

function useActive(): IsActive {
  const pathname = stripLocale(usePathname());
  return (href) =>
    pathname === href ||
    pathname.startsWith(`${href}/`) ||
    // "What you can make" is the second step of the fridge.
    (href === "/fridge" && pathname === "/ideas") ||
    // Writing or editing a recipe belongs to the cookbook.
    (href === "/cookbook" && (pathname === "/recipes/new" || /^\/recipes\/[^/]+\/edit$/.test(pathname)));
}

/*
 * The pathname is request data on dynamic routes, so each nav renders without a
 * highlighted item in the static shell and picks up the active tab as it streams in.
 */

/** Inline links for the desktop header. */
export function DesktopNav({ badges = {} }: { badges?: Badges }) {
  return (
    <Suspense fallback={<DesktopNavView isActive={none} badges={badges} />}>
      <DesktopNavActive badges={badges} />
    </Suspense>
  );
}

function DesktopNavActive({ badges }: { badges: Badges }) {
  return <DesktopNavView isActive={useActive()} badges={badges} />;
}

function DesktopNavView({ isActive, badges }: { isActive: IsActive; badges: Badges }) {
  const { t } = useI18n();
  return (
    <nav aria-label={t.nav.main} className="hidden items-center gap-1 md:flex">
      {ITEMS.filter((i) => i.desktop).map(({ href, key }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(href) ? "page" : undefined}
          className="relative rounded-full px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-frost-deep hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:text-frost"
        >
          {t.nav[key]}
          {badges[href] ? (
            <span className="absolute -top-1.5 -end-1.5">{badges[href]}</span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}

/** Thumb-reach tab bar on phones. */
export function MobileTabBar({ badges = {} }: { badges?: Badges }) {
  return (
    <Suspense fallback={<MobileTabBarView isActive={none} badges={badges} />}>
      <MobileTabBarActive badges={badges} />
    </Suspense>
  );
}

function MobileTabBarActive({ badges }: { badges: Badges }) {
  return <MobileTabBarView isActive={useActive()} badges={badges} />;
}

function MobileTabBarView({ isActive, badges }: { isActive: IsActive; badges: Badges }) {
  const { t } = useI18n();
  return (
    <nav
      aria-label={t.nav.main}
      className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-shelf bg-card/95 backdrop-blur md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {ITEMS.map(({ href, key, Icon }) => {
          const active = isActive(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 pt-2.5 pb-2 text-[11px] font-medium ${
                  active ? "text-basil-deep" : "text-ink-soft"
                }`}
              >
                <span
                  className={`relative flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                    active ? "bg-basil-pale" : ""
                  }`}
                >
                  <Icon className="size-5" />
                  {badges[href] ? (
                    <span className="absolute -top-1.5 end-0.5">{badges[href]}</span>
                  ) : null}
                </span>
                {t.nav[key]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
