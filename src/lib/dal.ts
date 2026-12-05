import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/db";
import { users } from "@/db/schema";
import { isTheme, hasLocale, type Locale, type Theme } from "@/i18n/config";
import { getActionLocale } from "@/i18n/action";

export type CurrentUser = {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
  hasPassword: boolean;
  theme: Theme | null;
  locale: Locale | null;
};

/** The signed-in user (fresh from the database), or null. Deduplicated per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // Mark this as request-time work first: Auth.js uses crypto internally, which Cache Components
  // rejects in anything that could be prerendered.
  await connection();
  // A cookie that no longer decrypts (old secret, tampered) counts as signed out.
  // The proxy clears it on the way in.
  const session = await auth().catch(() => null);
  const id = session?.user?.id;
  if (!id) return null;

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      image: users.image,
      passwordHash: users.passwordHash,
      theme: users.theme,
      locale: users.locale,
    })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  if (!user) return null;

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    hasPassword: !!user.passwordHash,
    theme: isTheme(user.theme) ? user.theme : null,
    locale: hasLocale(user.locale) ? user.locale : null,
  };
});

/**
 * The signed-in user; redirects to sign-in when there is none. The proxy already sends
 * visitors without a valid session to sign-in with their destination, so this only
 * catches sessions whose account no longer exists.
 */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/${await getActionLocale()}/signin?reason=expired`);
  return user;
}
