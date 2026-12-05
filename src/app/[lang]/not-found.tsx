import { Suspense } from "react";
import { Link } from "@/components/link";
import { PublicHeader } from "@/components/public-header";
import { buttonClass } from "@/components/styles";
import type { Dictionary } from "@/i18n/dictionaries";
import { getDictionary } from "@/i18n/server";
import { getCurrentUser } from "@/lib/dal";

export default async function NotFound() {
  const { t } = await getDictionary();
  return (
    <>
      <title>{`${t.meta.notFound} · FoodAdviser`}</title>
      <PublicHeader />
      <main id="main" className="flex flex-1 flex-col items-center justify-center gap-4 px-4 pt-10 pb-20 text-center">
        <EmptyFridge />
        <p className="font-display text-6xl font-extrabold">404</p>
        <h1 className="font-display text-2xl font-bold text-balance">{t.notFound.title}</h1>
        <p className="max-w-xs text-ink-soft text-pretty">{t.notFound.body}</p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
          <Suspense fallback={<SignedOutActions t={t} />}>
            <Actions t={t} />
          </Suspense>
        </div>
      </main>
    </>
  );
}

/** Signed in: back to the fridge. Signed out: home, or sign in. */
async function Actions({ t }: { t: Dictionary }) {
  const user = await getCurrentUser();
  if (!user) return <SignedOutActions t={t} />;
  return (
    <>
      <Link href="/fridge" className={buttonClass.primary}>
        {t.notFound.back}
      </Link>
      <Link href="/" className={buttonClass.ghost}>
        {t.notFound.home}
      </Link>
    </>
  );
}

function SignedOutActions({ t }: { t: Dictionary }) {
  return (
    <>
      <Link href="/" className={buttonClass.primary}>
        {t.notFound.home}
      </Link>
      <Link href="/signin" className={`${buttonClass.ghost} py-3`}>
        {t.landing.signIn}
      </Link>
    </>
  );
}

function EmptyFridge() {
  return (
    <svg viewBox="0 0 96 120" className="mb-2 h-28 w-auto text-shelf" aria-hidden>
      <rect x="6" y="4" width="84" height="112" rx="14" fill="var(--color-card)" stroke="currentColor" strokeWidth="3" />
      <path d="M6 44h84" stroke="currentColor" strokeWidth="3" />
      <path d="M18 18v14M18 56v20" stroke="var(--color-ink-soft)" strokeWidth="4" strokeLinecap="round" />
      <path d="M26 92h44" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 8" />
      <circle cx="68" cy="26" r="4" fill="none" stroke="var(--color-tomato)" strokeWidth="2.5" />
    </svg>
  );
}
