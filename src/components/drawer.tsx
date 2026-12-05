"use client";

import {
  useEffect,
  useId,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { useI18n } from "@/i18n/client";
import { CheckIcon, XIcon } from "./icons";

/* iOS sheet motion: quick start, long soft landing. */
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const DURATION = 320;
const HIDDEN = "translateY(calc(100% + 2rem))";
/** Drag further than this, or flick faster than this (px/ms), and the sheet closes. */
const CLOSE_DISTANCE = 120;
const CLOSE_VELOCITY = 0.5;

/**
 * Bottom sheet in the style of iOS: grabber, header with icon and title, content
 * that scrolls inside. Closes on swipe down, Escape, the close button or a tap
 * outside. Built on a modal <dialog>, so focus stays inside while it is open.
 */
export function Drawer({
  open,
  onClose,
  title,
  description,
  icon,
  initialFocus,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  /** Shown in a rounded tile next to the title, like the app icon in a share sheet. */
  icon?: ReactNode;
  /** Element to focus when the sheet opens (defaults to the first focusable one). */
  initialFocus?: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; lastY: number; lastT: number; v: number } | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Open and close with an animation. Everything is imperative (Web Animations),
  // so dragging never re-renders the sheet's contents.
  useEffect(() => {
    const dialog = dialogRef.current;
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (!dialog || !panel || !backdrop) return;

    if (open) {
      // Reopened while still closing: drop the closing animation first.
      panel.getAnimations().forEach((a) => a.cancel());
      backdrop.getAnimations().forEach((a) => a.cancel());
      panel.style.transform = "";
      if (!dialog.open) {
        dialog.showModal();
        initialFocus?.current?.focus();
      }
      panel.animate([{ transform: HIDDEN }, { transform: "translateY(0)" }], {
        duration: DURATION,
        easing: EASE,
      });
      backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DURATION, easing: "ease-out" });
      const root = document.documentElement;
      const previous = root.style.overflow;
      root.style.overflow = "hidden";
      return () => {
        root.style.overflow = previous;
      };
    }

    if (!dialog.open) return;
    // Close from wherever the sheet is now (it may be half dragged down).
    const from = panel.style.transform || "translateY(0)";
    const slide = panel.animate([{ transform: from }, { transform: HIDDEN }], {
      duration: DURATION,
      easing: EASE,
      fill: "forwards",
    });
    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DURATION, fill: "forwards" });
    slide.onfinish = () => {
      dialog.close();
      panel.style.transform = "";
      panel.getAnimations().forEach((a) => a.cancel());
      backdrop.getAnimations().forEach((a) => a.cancel());
    };
    return () => {
      slide.onfinish = null;
    };
  }, [open, initialFocus]);

  const requestClose = () => onCloseRef.current();

  /* ----------------------------- swipe to close ----------------------------- */

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    // Let buttons in the header keep working.
    if ((e.target as HTMLElement).closest("button, a, input, textarea, select")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { startY: e.clientY, lastY: e.clientY, lastT: e.timeStamp, v: 0 };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const panel = panelRef.current;
    if (!d || !panel) return;
    const dt = Math.max(1, e.timeStamp - d.lastT);
    d.v = (e.clientY - d.lastY) / dt;
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    const dy = e.clientY - d.startY;
    // Down follows the finger; up resists, like iOS.
    const offset = dy > 0 ? dy : -Math.sqrt(-dy) * 2;
    panel.style.transform = `translateY(${offset}px)`;
    if (backdropRef.current) {
      backdropRef.current.style.opacity = String(Math.max(0, 1 - Math.max(0, dy) / panel.offsetHeight));
    }
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const panel = panelRef.current;
    drag.current = null;
    if (!d || !panel) return;
    const dy = e.clientY - d.startY;
    if (backdropRef.current) backdropRef.current.style.opacity = "";
    if (dy > CLOSE_DISTANCE || (dy > 10 && d.v > CLOSE_VELOCITY)) {
      requestClose();
      return;
    }
    // Spring back.
    const from = panel.style.transform;
    panel.style.transform = "";
    if (from) {
      panel.animate([{ transform: from }, { transform: "translateY(0)" }], {
        duration: 260,
        easing: EASE,
      });
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-ink backdrop:bg-transparent"
    >
      <div ref={backdropRef} onClick={requestClose} className="absolute inset-0 bg-black/40" />
      <div
        ref={panelRef}
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[1.75rem] bg-sheet shadow-2xl shadow-shade/30 md:bottom-4 md:rounded-[1.75rem]"
      >
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="shrink-0 cursor-grab touch-none px-4 pt-2 pb-3 select-none active:cursor-grabbing"
        >
          <div aria-hidden className="mx-auto h-[5px] w-9 rounded-full bg-shelf" />
          <div className="mt-3 flex items-center gap-3">
            {icon ? (
              <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-card text-basil-deep">
                {icon}
              </div>
            ) : null}
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="truncate font-display text-lg leading-tight font-bold">
                {title}
              </h2>
              {description ? (
                <p id={descriptionId} className="mt-0.5 line-clamp-2 text-sm text-ink-soft">
                  {description}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={requestClose}
              aria-label={t.common.close}
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-frost-deep text-ink-soft transition-colors hover:text-ink"
            >
              <XIcon className="size-4" />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </dialog>
  );
}

/** A titled group inside a drawer, like "Recent contacts" in the iOS share sheet. */
export function DrawerSection({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="mt-5 first:mt-1">
      {title ? <h3 className="mb-2 px-1 text-[13px] font-semibold text-ink-soft">{title}</h3> : null}
      {children}
    </section>
  );
}

export type DrawerOption<T extends string> = {
  value: T;
  label: string;
  hint?: string;
  icon?: ReactNode;
};

/** Pick one: a grouped list with a checkmark on the chosen row. */
export function DrawerOptions<T extends string>({
  label,
  options,
  value,
  onSelect,
}: {
  label: string;
  options: DrawerOption<T>[];
  value: T | null;
  onSelect: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="overflow-hidden rounded-2xl bg-card">
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onSelect(option.value)}
            className="flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-start transition-colors not-first:border-t not-first:border-shelf/60 hover:bg-frost-deep/50 active:bg-frost-deep"
          >
            {option.icon ? (
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-frost-deep text-ink-soft">
                {option.icon}
              </span>
            ) : null}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{option.label}</span>
              {option.hint ? (
                <span className="block truncate text-xs text-ink-soft">{option.hint}</span>
              ) : null}
            </span>
            {checked ? <CheckIcon className="size-5 shrink-0 text-basil" /> : null}
          </button>
        );
      })}
    </div>
  );
}

export type DrawerAction = {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  tone?: "danger";
  disabled?: boolean;
};

/** A row of round grey buttons with labels underneath, like the share-sheet actions. */
export function DrawerActions({ actions }: { actions: DrawerAction[] }) {
  return (
    <ul className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto">
      {actions.map((action) => (
        <li key={action.label} className="w-[5.25rem] shrink-0">
          <button
            type="button"
            onClick={action.onClick}
            disabled={action.disabled}
            className="group flex w-full flex-col items-center gap-2 rounded-2xl px-1 py-2 disabled:opacity-40"
          >
            <span
              className={`flex size-15 items-center justify-center rounded-full bg-card transition-transform group-active:scale-95 ${
                action.tone === "danger" ? "text-tomato-ink" : "text-ink"
              }`}
            >
              {action.icon}
            </span>
            <span
              className={`text-center text-xs leading-tight font-medium ${
                action.tone === "danger" ? "text-tomato-ink" : "text-ink"
              }`}
            >
              {action.label}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** A grouped list of commands (label + icon at the end), like "Copy" in a share sheet. */
export function DrawerMenu({ items }: { items: DrawerAction[] }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-card">
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          onClick={item.onClick}
          disabled={item.disabled}
          className={`flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-start font-medium transition-colors not-first:border-t not-first:border-shelf/60 hover:bg-frost-deep/50 active:bg-frost-deep disabled:opacity-50 ${
            item.tone === "danger" ? "text-tomato-ink" : "text-ink"
          }`}
        >
          <span className="flex-1">{item.label}</span>
          <span className="shrink-0 [&>svg]:size-5">{item.icon}</span>
        </button>
      ))}
    </div>
  );
}
