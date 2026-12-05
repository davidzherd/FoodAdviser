"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { localizePath } from "@/i18n/config";
import { useI18n } from "@/i18n/client";

/** next/link that keeps the current language: href="/fridge" -> "/he/fridge". */
export function Link({ href, ...props }: ComponentProps<typeof NextLink>) {
  const { locale } = useI18n();
  return <NextLink href={typeof href === "string" ? localizePath(href, locale) : href} {...props} />;
}

/** Same as Link, for router.push/replace. */
export function useLocalHref() {
  const { locale } = useI18n();
  return (path: string) => localizePath(path, locale);
}
