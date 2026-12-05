import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthCard, GoogleButton, OrDivider } from "@/components/auth-card";
import { EmailAuthForm, type AuthNotice } from "@/components/auth-forms";
import { Link } from "@/components/link";
import { localizePath, safeNext, stripLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { getCurrentUser } from "@/lib/dal";

export async function generateMetadata() {
  const { t } = await getDictionary();
  return { title: t.meta.signIn };
}

export default async function SignInPage({ searchParams }: PageProps<"/[lang]/signin">) {
  const { t } = await getDictionary();
  return (
    <Suspense
      fallback={
        <AuthCard title={t.auth.signInTitle} lead={t.auth.signInLead} footer={null}>
          <div aria-busy className="h-72 animate-pulse rounded-2xl bg-frost" />
        </AuthCard>
      }
    >
      <SignIn searchParams={searchParams} />
    </Suspense>
  );
}

async function SignIn({ searchParams }: Pick<PageProps<"/[lang]/signin">, "searchParams">) {
  const { locale, t } = await getDictionary();
  const params = await searchParams;
  const next = stripLocale(safeNext(params.next));
  if (await getCurrentUser()) redirect(localizePath(next, locale));

  // Auth.js sends Google sign-ins for an email that already has a password here;
  // the proxy adds reason=expired when a session cookie stopped working.
  const notice: AuthNotice | null =
    params.error === "OAuthAccountNotLinked"
      ? { tone: "error", text: t.auth.errors.passwordAccount }
      : params.error
        ? { tone: "error", text: t.auth.errors.generic }
        : params.reason === "expired"
          ? { tone: "info", text: t.auth.sessionEnded }
          : null;
  const nextQuery = next === "/fridge" ? "" : `?next=${encodeURIComponent(next)}`;

  return (
    <AuthCard
      title={t.auth.signInTitle}
      lead={t.auth.signInLead}
      footer={
        <>
          {t.auth.noAccount}{" "}
          <Link href={`/register${nextQuery}`} className="font-semibold text-basil-deep underline-offset-4 hover:underline">
            {t.auth.createAccount}
          </Link>
        </>
      }
    >
      <EmailAuthForm
        mode="signin"
        next={next}
        notice={notice}
        before={
          <>
            <GoogleButton next={next} t={t} />
            <OrDivider t={t} />
          </>
        }
      />
    </AuthCard>
  );
}
