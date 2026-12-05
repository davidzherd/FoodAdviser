import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/dal";
import { SettingsForm } from "./settings-form";

export async function generateMetadata() {
  const { t } = await getDictionary();
  return { title: t.meta.settings };
}

export default async function SettingsPage() {
  const { t } = await getDictionary();
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title={t.settings.title} />
      <Suspense fallback={<SettingsSkeleton />}>
        <Settings />
      </Suspense>
    </div>
  );
}

async function Settings() {
  const user = await requireUser();
  return (
    <SettingsForm
      user={{
        name: user.name ?? "",
        email: user.email,
        image: user.image,
        hasPassword: user.hasPassword,
        theme: user.theme ?? "system",
      }}
    />
  );
}

function SettingsSkeleton() {
  return (
    <div aria-busy className="space-y-6">
      <div className="h-56 animate-pulse rounded-3xl bg-card" />
      <div className="h-28 animate-pulse rounded-3xl bg-card" />
      <div className="h-28 animate-pulse rounded-3xl bg-card" />
    </div>
  );
}
