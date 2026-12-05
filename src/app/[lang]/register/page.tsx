import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthCard, GoogleButton, OrDivider } from "@/components/auth-card";
import { EmailAuthForm } from "@/components/auth-forms";
import { Link } from "@/components/link";
import { localizePath, safeNext, stripLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/server";
import { getCurrentUser } from "@/lib/dal";

export async function generateMetadata() {
  const { t } = await getDictionary();
  return { title: t.meta.register };
}

export default async function RegisterPage({ searchParams }: PageProps<"/[lang]/register">) {
  const { t } = await getDictionary();
  return (
    <Suspense
      fallback={
        <AuthCard title={t.auth.registerTitle} lead={t.auth.registerLead} footer={null}>
          <div aria-busy className="h-80 animate-pulse rounded-2xl bg-frost" />
        </AuthCard>
      }
    >
      <Register searchParams={searchParams} />
    </Suspense>
  );
}

async function Register({ searchParams }: Pick<PageProps<"/[lang]/register">, "searchParams">) {
  const { locale, t } = await getDictionary();
  const params = await searchParams;
  const next = stripLocale(safeNext(params.next));
  if (await getCurrentUser()) redirect(localizePath(next, locale));
  const nextQuery = next === "/fridge" ? "" : `?next=${encodeURIComponent(next)}`;

  return (
    <AuthCard
      title={t.auth.registerTitle}
      lead={t.auth.registerLead}
      footer={
        <>
          {t.auth.haveAccount}{" "}
          <Link href={`/signin${nextQuery}`} className="font-semibold text-basil-deep underline-offset-4 hover:underline">
            {t.auth.signInButton}
          </Link>
        </>
      }
    >
      <EmailAuthForm
        mode="register"
        next={next}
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
