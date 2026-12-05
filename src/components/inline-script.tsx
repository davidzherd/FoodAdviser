"use client";

/**
 * A script that runs while the HTML is parsed (before first paint) on the server-rendered
 * page, and is inert when React renders on the client, so React doesn't warn about it.
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
