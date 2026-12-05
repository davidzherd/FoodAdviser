"use client";

import { useActionState, useEffect, useId, useState, type ReactNode } from "react";
import { register, signInWithPassword, type AuthErrorCode, type AuthFormState } from "@/app/actions";
import { useI18n } from "@/i18n/client";
import { EyeIcon } from "./icons";
import { buttonClass, fieldClass, labelClass } from "./styles";

export type AuthNotice = { tone: "error" | "info"; text: string };

/** Which fields a server error is about, so they can be marked invalid. */
const ERROR_FIELDS: Partial<Record<AuthErrorCode, ("name" | "email" | "password")[]>> = {
  nameRequired: ["name"],
  emailInvalid: ["email"],
  passwordShort: ["password"],
  invalid: ["email", "password"],
};

/**
 * Email + password sign-in or sign-up. Errors come back from the server action.
 *
 * All messages share one slot at the top of the card: a notice from the URL (a failed
 * Google sign-in, an ended session) until the form returns its own error, which replaces it.
 * `before` (the Google button) sits between that slot and the form.
 */
export function EmailAuthForm({
  mode,
  next,
  notice,
  before,
}: {
  mode: "signin" | "register";
  next: string;
  notice?: AuthNotice | null;
  before?: ReactNode;
}) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    mode === "signin" ? signInWithPassword : register,
    undefined,
  );
  const [showPassword, setShowPassword] = useState(false);
  const id = useId();
  const messageId = `${id}-message`;

  const message: AuthNotice | null = state?.error
    ? { tone: "error", text: t.auth.errors[state.error] }
    : (notice ?? null);
  const invalid = new Set(state?.error ? (ERROR_FIELDS[state.error] ?? []) : []);
  const fieldProps = (field: "name" | "email" | "password") =>
    invalid.has(field) ? { "aria-invalid": true, "aria-describedby": messageId } : {};

  // The notice has been shown; drop ?error / ?reason so a reload doesn't show it again.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("error") && !url.searchParams.has("reason")) return;
    url.searchParams.delete("error");
    url.searchParams.delete("reason");
    window.history.replaceState(window.history.state, "", url);
  }, []);

  return (
    <>
      <div aria-live="polite" aria-atomic>
        {message ? (
          <p
            id={messageId}
            className={`mb-5 rounded-xl px-4 py-3 text-sm ${
              message.tone === "error" ? "bg-tomato-pale text-tomato-ink" : "bg-basil-pale text-basil-deep"
            }`}
          >
            {message.text}
          </p>
        ) : null}
      </div>

      {before}

      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        {mode === "register" ? (
          <div>
            <label htmlFor={`${id}-name`} className={labelClass}>
              {t.auth.name}
            </label>
            <input
              id={`${id}-name`}
              name="name"
              required
              maxLength={80}
              autoComplete="name"
              defaultValue={state?.name}
              className={fieldClass}
              {...fieldProps("name")}
            />
          </div>
        ) : null}
        <div>
          <label htmlFor={`${id}-email`} className={labelClass}>
            {t.auth.email}
          </label>
          <input
            id={`${id}-email`}
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            inputMode="email"
            dir="ltr"
            defaultValue={state?.email}
            className={`${fieldClass} text-start`}
            {...fieldProps("email")}
          />
        </div>
        <div>
          <label htmlFor={`${id}-password`} className={labelClass}>
            {t.auth.password}
          </label>
          <div className="relative">
            <input
              id={`${id}-password`}
              name="password"
              type={showPassword ? "text" : "password"}
              required
              minLength={mode === "register" ? 8 : undefined}
              maxLength={200}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              dir="ltr"
              className={`${fieldClass} pe-14 text-start`}
              {...fieldProps("password")}
              aria-describedby={
                [mode === "register" ? `${id}-hint` : "", invalid.has("password") ? messageId : ""]
                  .filter(Boolean)
                  .join(" ") || undefined
              }
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
              aria-pressed={showPassword}
              className="absolute end-1 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-ink-soft hover:bg-frost"
            >
              <EyeIcon off={showPassword} className="size-5" />
            </button>
          </div>
          {mode === "register" ? (
            <p id={`${id}-hint`} className="mt-1.5 text-xs text-ink-soft">
              {t.auth.passwordHint}
            </p>
          ) : null}
        </div>

        <button type="submit" disabled={pending} className={`${buttonClass.primary} w-full py-3.5`}>
          {mode === "signin"
            ? pending
              ? t.auth.signingIn
              : t.auth.signInButton
            : pending
              ? t.auth.creating
              : t.auth.registerButton}
        </button>
        {mode === "signin" ? <p className="text-center text-xs text-ink-soft">{t.auth.googleHint}</p> : null}
      </form>
    </>
  );
}
