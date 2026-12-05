"use client";

import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { LOCALES, LOCALE_COOKIE, LOCALE_NAMES, THEME_COOKIE, localizePath, stripLocale, type Locale, type Theme } from "@/i18n/config";
import { useI18n } from "@/i18n/client";
import { Drawer, DrawerOptions } from "./drawer";
import { AutoThemeIcon, ChevronUpDownIcon, GlobeIcon, MoonIcon, SunIcon } from "./icons";

const YEAR = 60 * 60 * 24 * 365;
const controlClass =
  "flex h-11 items-center gap-1.5 rounded-full border border-shelf bg-card px-3 text-sm font-semibold text-ink transition-colors hover:border-ink/30";

/** Language picker for signed-out pages: same page, other language. */
export function LanguageSelect() {
  const { locale, t } = useI18n();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const change = (next: Locale) => {
    if (next === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${YEAR}; SameSite=Lax`;
    // A full load, so <html lang/dir> and the fonts switch with the language.
    window.location.assign(localizePath(stripLocale(pathname), next) + window.location.search);
  };

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${t.public.language}: ${LOCALE_NAMES[locale]}`}
        onClick={() => setOpen(true)}
        className={controlClass}
      >
        <GlobeIcon className="size-4.5 text-ink-soft" />
        <span aria-hidden className="uppercase">{locale}</span>
        <ChevronUpDownIcon className="size-4 text-ink-soft" />
      </button>
      <Drawer open={open} onClose={() => setOpen(false)} title={t.public.language} icon={<GlobeIcon className="size-5" />}>
        <DrawerOptions
          label={t.public.language}
          options={LOCALES.map((l) => ({ value: l, label: LOCALE_NAMES[l] }))}
          value={locale}
          onSelect={(l) => {
            setOpen(false);
            change(l);
          }}
        />
      </Drawer>
    </>
  );
}

const ORDER: Theme[] = ["system", "light", "dark"];

function readTheme(): Theme {
  const value = document.documentElement.getAttribute("data-theme");
  return value === "light" || value === "dark" ? value : "system";
}

function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

/** Cycles Automatic → Light → Dark on this device (signed-in users also have it in Settings). */
export function ThemeToggle() {
  const { t } = useI18n();
  // The pre-paint script in the layout applies the cookie as data-theme; follow that attribute.
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "system" as Theme);

  const cycle = () => {
    const next = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length];
    const root = document.documentElement;
    if (next === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", next);
    document.cookie =
      next === "system"
        ? `${THEME_COOKIE}=; path=/; max-age=0; SameSite=Lax`
        : `${THEME_COOKIE}=${next}; path=/; max-age=${YEAR}; SameSite=Lax`;
  };

  const Icon = theme === "light" ? SunIcon : theme === "dark" ? MoonIcon : AutoThemeIcon;
  return (
    <button
      type="button"
      onClick={cycle}
      aria-label={`${t.public.theme}: ${t.settings.themes[theme]}`}
      title={`${t.public.theme}: ${t.settings.themes[theme]}`}
      className={`${controlClass} w-11 justify-center px-0`}
    >
      <Icon className="size-5" />
    </button>
  );
}
