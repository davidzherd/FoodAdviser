"use client";

import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { Drawer, DrawerActions, DrawerMenu, DrawerOptions, type DrawerOption } from "./drawer";
import { CameraIcon, ChevronUpDownIcon, ImageIcon, TrashIcon } from "./icons";
import { fieldClass } from "./styles";

/**
 * A select whose options open in a bottom sheet. Pass `name` to submit the value
 * with a form (a hidden input carries it).
 */
export function SelectField<T extends string>({
  id,
  name,
  label,
  title,
  icon,
  options,
  value,
  onChange,
  placeholder,
  className = fieldClass,
}: {
  id?: string;
  name?: string;
  /** Accessible name of the option list, and the sheet title unless `title` is given. */
  label: string;
  title?: string;
  icon?: ReactNode;
  /** `short`: shown on the field when picked, if the full label is too long for it. */
  options: (DrawerOption<T> & { short?: string })[];
  value: T | null;
  onChange: (value: T) => void;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <>
      {name ? <input type="hidden" name={name} value={value ?? ""} /> : null}
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={`${className} flex items-center justify-between gap-2 text-start`}
      >
        <span className={`truncate ${selected ? "" : "text-ink-soft/60"}`}>
          {selected ? (selected.short ?? selected.label) : placeholder}
        </span>
        <ChevronUpDownIcon className="size-4 shrink-0 text-ink-soft" />
      </button>
      <Drawer open={open} onClose={() => setOpen(false)} title={title ?? label} icon={icon}>
        <DrawerOptions
          label={label}
          options={options}
          value={value}
          onSelect={(v) => {
            onChange(v);
            setOpen(false);
          }}
        />
      </Drawer>
    </>
  );
}

const subscribeNoop = () => () => {};

/** True on phones and tablets, where "Take photo" opens the camera. */
function useTouchDevice() {
  return useSyncExternalStore(
    subscribeNoop,
    () => window.matchMedia("(pointer: coarse)").matches,
    () => false,
  );
}

/**
 * Take a photo / choose one / remove it, as a row of round buttons. Must be rendered
 * inside the open dialog: everything outside a modal dialog is inert.
 */
export function PhotoActions({
  hasPhoto,
  onFile,
  onRemove,
  disabled,
  libraryId,
}: {
  hasPhoto: boolean;
  onFile: (file: File) => void;
  onRemove?: () => void;
  disabled?: boolean;
  /** id for the "choose from library" input, so a <label htmlFor> elsewhere can open it. */
  libraryId?: string;
}) {
  const { t } = useI18n();
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const touch = useTouchDevice();

  const pick = (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = "";
    if (file) onFile(file);
  };

  return (
    <>
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => pick(e.currentTarget)}
      />
      <input
        ref={library}
        id={libraryId}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => pick(e.currentTarget)}
      />
      <DrawerActions
        actions={[
          ...(touch
            ? [
                {
                  label: t.photo.take,
                  icon: <CameraIcon className="size-6" />,
                  onClick: () => camera.current?.click(),
                  disabled,
                },
              ]
            : []),
          {
            label: t.photo.library,
            icon: <ImageIcon className="size-6" />,
            onClick: () => library.current?.click(),
            disabled,
          },
          ...(hasPhoto && onRemove
            ? [
                {
                  label: t.photo.remove,
                  icon: <TrashIcon className="size-6" />,
                  tone: "danger" as const,
                  onClick: onRemove,
                  disabled,
                },
              ]
            : []),
        ]}
      />
    </>
  );
}

/** The sheet behind every photo button. */
export function PhotoDrawer({
  open,
  onClose,
  title,
  description,
  icon,
  hasPhoto,
  onFile,
  onRemove,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: ReactNode;
  icon?: ReactNode;
  hasPhoto: boolean;
  onFile: (file: File) => void;
  onRemove?: () => void;
}) {
  const { t } = useI18n();
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={title ?? t.photo.title}
      description={description}
      icon={icon ?? <CameraIcon className="size-6" />}
    >
      <PhotoActions
        hasPhoto={hasPhoto}
        onFile={(file) => {
          onClose();
          onFile(file);
        }}
        onRemove={
          onRemove
            ? () => {
                onClose();
                onRemove();
              }
            : undefined
        }
      />
    </Drawer>
  );
}

/** "Are you sure?" as a sheet: a short explanation, one red action and Cancel. */
export function ConfirmDrawer({
  open,
  onClose,
  title,
  description,
  icon,
  confirmLabel,
  confirmIcon,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: ReactNode;
  icon?: ReactNode;
  confirmLabel: string;
  confirmIcon: ReactNode;
  onConfirm: () => void;
}) {
  const { t } = useI18n();
  return (
    <Drawer open={open} onClose={onClose} title={title} icon={icon}>
      <p className="px-1 pb-4 text-ink-soft">{description}</p>
      <DrawerMenu
        items={[
          {
            label: confirmLabel,
            icon: confirmIcon,
            tone: "danger",
            onClick: () => {
              onClose();
              onConfirm();
            },
          },
        ]}
      />
      <button
        type="button"
        onClick={onClose}
        className="mt-3 min-h-12 w-full rounded-2xl bg-card font-semibold text-ink transition-colors hover:bg-frost-deep/50"
      >
        {t.common.cancel}
      </button>
    </Drawer>
  );
}
