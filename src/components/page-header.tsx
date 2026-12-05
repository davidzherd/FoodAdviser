import type { ReactNode } from "react";

export function PageHeader({
  title,
  lead,
  action,
}: {
  title: string;
  lead?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4 md:mb-8">
      <div className="min-w-0">
        <h1 className="font-display text-3xl leading-none font-extrabold tracking-tight md:text-5xl">
          {title}
        </h1>
        {lead ? <p className="mt-2 text-ink-soft md:text-lg">{lead}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-dashed border-shelf bg-card/60 px-6 py-12 text-center">
      <p className="font-display text-xl font-bold">{title}</p>
      {children ? <p className="mx-auto mt-2 max-w-sm text-ink-soft">{children}</p> : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

export { buttonClass } from "./styles";
