"use client";

import { useActionState, useState, useTransition, type ReactNode } from "react";
import {
  savePreferences,
  signOutAction,
  updateAvatar,
  updateName,
  type NameFormState,
} from "@/app/actions";
import { Avatar } from "@/components/avatar";
import {
  AutoThemeIcon,
  CameraIcon,
  GlobeIcon,
  LogOutIcon,
  MoonIcon,
  SunIcon,
} from "@/components/icons";
import { PhotoDrawer, SelectField } from "@/components/pickers";
import { buttonClass, fieldClass } from "@/components/styles";
import { LOCALES, LOCALE_NAMES, THEME_COOKIE, localizePath, type Locale, type Theme } from "@/i18n/config";
import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/client";
import { uploadImage } from "@/lib/upload-client";

type SettingsUser = {
  name: string;
  email: string | null;
  image: string | null;
  hasPassword: boolean;
  theme: Theme;
};

/** Apply a theme on this device right away (the server saves it in the background). */
function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", theme);
  document.cookie =
    theme === "system"
      ? `${THEME_COOKIE}=; path=/; max-age=0; SameSite=Lax`
      : `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; SameSite=Lax`;
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-sm font-semibold text-ink-soft">{title}</h2>
      <div className="overflow-hidden rounded-3xl bg-card">{children}</div>
    </section>
  );
}

const rowClass = "flex min-h-14 items-center gap-3 px-4 py-2 not-first:border-t not-first:border-shelf/60";
const triggerClass =
  "-me-2 max-w-[60%] rounded-xl px-2 py-1.5 text-ink-soft transition-colors hover:bg-frost-deep hover:text-ink";

export function SettingsForm({ user }: { user: SettingsUser }) {
  const { locale, t } = useI18n();
  const [theme, setTheme] = useState<Theme>(user.theme);
  const [, startSaving] = useTransition();
  const [switching, startSwitching] = useTransition();

  const changeTheme = (next: Theme) => {
    setTheme(next);
    applyTheme(next);
    startSaving(() => savePreferences({ theme: next }));
  };

  const changeLocale = (next: Locale) => {
    if (next === locale) return;
    startSwitching(async () => {
      await savePreferences({ locale: next });
      // A full load, so <html lang/dir> and the theme script start fresh in the new language.
      window.location.replace(localizePath("/settings", next));
    });
  };

  return (
    <div className="space-y-7">
      <Group title={t.settings.profile}>
        <ProfilePhoto name={user.name} image={user.image} />
        <NameForm name={user.name} />
      </Group>

      <Group title={t.settings.appearance}>
        <div className={rowClass}>
          <label htmlFor="theme" className="flex-1 font-medium">
            {t.settings.theme}
          </label>
          <SelectField
            id="theme"
            label={t.settings.theme}
            icon={<AutoThemeIcon className="size-6" />}
            value={theme}
            onChange={changeTheme}
            className={triggerClass}
            options={[
              { value: "system", label: t.settings.themes.system, hint: t.settings.themeHint, icon: <AutoThemeIcon className="size-4" /> },
              { value: "light", label: t.settings.themes.light, icon: <SunIcon className="size-4" /> },
              { value: "dark", label: t.settings.themes.dark, icon: <MoonIcon className="size-4" /> },
            ]}
          />
        </div>
        <div className={rowClass}>
          <label htmlFor="language" className="flex-1 font-medium">
            {t.settings.language}
            <span className="block text-xs font-normal text-ink-soft">{t.settings.languageHint}</span>
          </label>
          <SelectField
            id="language"
            label={t.settings.language}
            icon={<GlobeIcon className="size-6" />}
            value={locale}
            onChange={changeLocale}
            className={`${triggerClass} ${switching ? "opacity-50" : ""}`}
            options={LOCALES.map((l) => ({ value: l, label: LOCALE_NAMES[l] }))}
          />
        </div>
      </Group>

      <Group title={t.settings.account}>
        {user.email ? (
          <div className={rowClass}>
            <span className="flex-1 font-medium">{t.settings.email}</span>
            <span dir="ltr" className="min-w-0 truncate text-ink-soft">
              {user.email}
            </span>
          </div>
        ) : null}
        <div className={`${rowClass} text-sm text-ink-soft`}>
          {fmt(t.settings.signedInWith, {
            method: user.hasPassword ? t.settings.methodEmail : t.settings.methodGoogle,
          })}
        </div>
        <form action={signOutAction} className={rowClass}>
          <button className="-mx-4 -my-2 flex min-h-14 flex-1 items-center gap-3 px-4 font-semibold text-tomato-ink transition-colors hover:bg-tomato-pale/50">
            <LogOutIcon className="size-5 rtl:-scale-x-100" />
            {t.settings.signOut}
          </button>
        </form>
      </Group>
    </div>
  );
}

function ProfilePhoto({ name, image }: { name: string; image: string | null }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  const upload = (file: File) => {
    setFailed(false);
    startTransition(async () => {
      try {
        await updateAvatar(await uploadImage(file));
      } catch {
        setFailed(true);
      }
    });
  };

  return (
    <div className="flex flex-col items-center gap-3 px-4 pt-6 pb-5">
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={pending}
        aria-haspopup="dialog"
        aria-label={t.settings.changePhoto}
        className="group relative rounded-full transition-transform active:scale-95"
      >
        <Avatar name={name} image={image} size={88} className={pending ? "animate-pulse" : ""} />
        <span className="absolute -end-0.5 -bottom-0.5 flex size-8 items-center justify-center rounded-full bg-ink text-frost ring-4 ring-card">
          <CameraIcon className="size-4" />
        </span>
      </button>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={pending}
        className="text-sm font-semibold text-basil-deep"
      >
        {t.settings.changePhoto}
      </button>
      {failed ? (
        <p role="alert" className="text-sm text-tomato-ink">
          {t.photo.failed}
        </p>
      ) : null}
      <PhotoDrawer
        open={open}
        onClose={() => setOpen(false)}
        title={t.settings.changePhoto}
        description={name || undefined}
        icon={<Avatar name={name} image={image} size={44} />}
        hasPhoto={!!image}
        onFile={upload}
        onRemove={() => startTransition(() => updateAvatar(null))}
      />
    </div>
  );
}

function NameForm({ name }: { name: string }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<NameFormState, FormData>(updateName, undefined);
  const [value, setValue] = useState(name);
  const dirty = value.trim() !== name.trim();

  return (
    <form action={action} className="border-t border-shelf/60 px-4 pt-4 pb-5">
      <label htmlFor="name" className="mb-1.5 block text-sm font-semibold">
        {t.settings.name}
      </label>
      <div className="flex gap-2">
        <input
          id="name"
          name="name"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          required
          maxLength={80}
          autoComplete="name"
          className={`${fieldClass} bg-frost`}
        />
        <button type="submit" disabled={pending || !dirty} className={`${buttonClass.dark} shrink-0`}>
          {t.common.save}
        </button>
      </div>
      <p aria-live="polite" className="mt-1.5 min-h-5 text-sm">
        {state?.error ? (
          <span className="text-tomato-ink">{t.auth.errors.nameRequired}</span>
        ) : state?.ok && !dirty ? (
          <span className="text-basil-deep">{t.common.saved}</span>
        ) : null}
      </p>
    </form>
  );
}
