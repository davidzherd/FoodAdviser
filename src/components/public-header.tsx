import { Suspense } from "react";
import { getDictionary } from "@/i18n/server";
import { getCurrentUser } from "@/lib/dal";
import { Link } from "./link";
import { LanguageSelect, ThemeToggle } from "./public-controls";
import { Wordmark } from "./wordmark";

/** Header for the signed-out pages: brand, language, theme and a sign-in (or "My fridge") link. */
export async function PublicHeader({ showSignIn = true }: { showSignIn?: boolean }) {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 md:px-6 md:py-5">
      <Wordmark />
      <div className="flex items-center gap-2">
        <LanguageSelect />
        <ThemeToggle />
        {showSignIn ? (
          <Suspense fallback={null}>
            <AccountLink />
          </Suspense>
        ) : null}
      </div>
    </header>
  );
}

async function AccountLink() {
  const [{ t }, user] = await Promise.all([getDictionary(), getCurrentUser()]);
  return (
    <Link
      href={user ? "/fridge" : "/signin"}
      className="hidden h-11 items-center rounded-full px-3 text-sm font-semibold text-ink underline-offset-4 hover:underline min-[400px]:flex"
    >
      {user ? t.landing.myFridge : t.landing.signIn}
    </Link>
  );
}
