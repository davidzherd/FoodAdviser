import type { ReactNode } from "react";
import { signInWithGoogle } from "@/app/actions";
import type { Dictionary } from "@/i18n/dictionaries";
import { PublicHeader } from "./public-header";
import { buttonClass } from "./styles";

/**
 * The frame shared by the sign-in and register pages. The card sits near the top
 * (not centred) so a message appearing inside it doesn't make it jump.
 */
export function AuthCard({
  title,
  lead,
  children,
  footer,
}: {
  title: string;
  lead: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <>
      <PublicHeader showSignIn={false} />
      <main id="main" className="flex flex-1 justify-center px-4 pt-4 pb-10 sm:pt-[6vh]">
        <div className="w-full max-w-sm">
          <div className="rounded-3xl border border-shelf bg-card p-6 shadow-xl shadow-shade/5 sm:p-7">
            <h1 className="font-display text-3xl leading-tight font-extrabold tracking-tight text-balance">
              {title}
            </h1>
            <p className="mt-2 text-ink-soft text-pretty">{lead}</p>
            <div className="mt-7">{children}</div>
          </div>
          <p className="mt-5 text-center text-sm text-ink-soft">{footer}</p>
        </div>
      </main>
    </>
  );
}

export function GoogleButton({ next, t }: { next: string; t: Dictionary }) {
  return (
    <form action={signInWithGoogle}>
      <input type="hidden" name="next" value={next} />
      <button className={`${buttonClass.ghost} w-full py-3.5`}>
        <GoogleLogo />
        {t.auth.google}
      </button>
    </form>
  );
}

export function OrDivider({ t }: { t: Dictionary }) {
  return (
    <div className="my-5 flex items-center gap-3 text-xs font-semibold tracking-wider text-ink-soft uppercase">
      <span className="h-px flex-1 bg-shelf" />
      {t.auth.or}
      <span className="h-px flex-1 bg-shelf" />
    </div>
  );
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.6C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9Z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.6C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7Z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A11.9 11.9 0 0 1 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44Z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9Z" />
    </svg>
  );
}
