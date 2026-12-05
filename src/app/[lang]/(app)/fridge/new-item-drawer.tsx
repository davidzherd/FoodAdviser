"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { createFridgeItem, type NewFridgeItem } from "@/app/actions";
import { Drawer } from "@/components/drawer";
import { CameraIcon, PlusIcon } from "@/components/icons";
import { PhotoActions } from "@/components/pickers";
import { SmartImage } from "@/components/smart-image";
import { buttonClass, fieldClass, labelClass } from "@/components/styles";
import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/client";
import { uploadImage, type UploadedImage } from "@/lib/upload-client";

/**
 * "New item" sheet: a photo and a name, like the recipe form. The item is private to
 * the user and goes straight into their fridge.
 */
export function NewItemDrawer({
  open,
  onClose,
  defaultName,
  knownNames,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  defaultName: string;
  /** Lower-cased names already in the list, to say when the item exists. */
  knownNames: Set<string>;
  onCreated: (item: NewFridgeItem, existed: boolean) => void;
}) {
  const { t } = useI18n();
  const nameInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(defaultName);
  const [image, setImage] = useState<UploadedImage | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const exists = useMemo(() => knownNames.has(name.trim().toLowerCase()), [knownNames, name]);

  const upload = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      setImage(await uploadImage(file));
    } catch {
      setError(t.photo.failed);
    } finally {
      setUploading(false);
    }
  };

  const submit = () => {
    if (!name.trim()) {
      setError(t.newItem.errors.name);
      nameInput.current?.focus();
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await createFridgeItem({ name, image });
      if ("error" in result) {
        setError(t.newItem.errors[result.error]);
        return;
      }
      onCreated(result.item, result.existed);
      onClose();
    });
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={t.newItem.title}
      description={t.newItem.lead}
      icon={<PlusIcon className="size-6" />}
      initialFocus={nameInput}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="space-y-5"
      >
        <div>
          {/* Tapping the photo area opens the photo library. */}
          <label
            htmlFor="new-item-photo"
            className="relative flex aspect-[2/1] cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-shelf bg-card text-ink-soft transition-colors hover:border-basil"
          >
            {image ? (
              <SmartImage src={image.url} alt="" fill sizes="(min-width: 512px) 480px, 100vw" className="object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-1 px-6 text-center">
                <CameraIcon className="size-7" />
                <span className="text-sm font-semibold text-ink">
                  {uploading ? t.form.uploading : t.form.photoAdd}
                </span>
                <span className="text-xs">
                  {t.newItem.photoHint} {t.common.optional}
                </span>
              </span>
            )}
            {uploading ? <span className="absolute inset-0 animate-pulse bg-card/50" /> : null}
          </label>
          <div className="mt-3">
            <PhotoActions
              hasPhoto={!!image}
              onFile={upload}
              onRemove={() => setImage(null)}
              disabled={uploading || pending}
              libraryId="new-item-photo"
            />
          </div>
        </div>

        <div>
          <label htmlFor="new-item-name" className={labelClass}>
            {t.newItem.name}
          </label>
          <input
            ref={nameInput}
            id="new-item-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={60}
            autoComplete="off"
            enterKeyHint="done"
            placeholder={t.newItem.namePlaceholder}
            aria-describedby={exists ? "new-item-exists" : undefined}
            className={fieldClass}
          />
          {exists ? (
            <p id="new-item-exists" className="mt-1.5 text-sm text-basil-deep">
              {fmt(t.newItem.exists, { name: name.trim() })}
            </p>
          ) : null}
        </div>

        {error ? (
          <p role="alert" className="rounded-xl bg-tomato-pale px-4 py-3 text-sm text-tomato-ink">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={pending || uploading}
          className={`${buttonClass.primary} w-full py-3.5 text-base`}
        >
          {pending ? t.newItem.saving : t.newItem.save}
        </button>
      </form>
    </Drawer>
  );
}
