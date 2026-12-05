import type { MetadataRoute } from "next";
import { LOCALES } from "@/i18n/config";
import { SITE_URL } from "@/lib/site-url";

const PRIVATE = ["fridge", "ideas", "meals", "cookbook", "recipes", "settings"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", ...LOCALES.flatMap((locale) => PRIVATE.map((page) => `/${locale}/${page}`))],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
