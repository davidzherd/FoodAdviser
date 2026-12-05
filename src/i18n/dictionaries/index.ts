import type { Locale } from "../config";
import { en, type Dictionary } from "./en";
import { he } from "./he";
import { ru } from "./ru";

export type { Dictionary };

const DICTIONARIES: Record<Locale, Dictionary> = { en, he, ru };

export function dictionaryFor(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}
