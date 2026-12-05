"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { uploadImage, type UploadedImage } from "@/lib/upload-client";
import { CameraIcon } from "./icons";
import { PhotoDrawer } from "./pickers";
import { SmartImage } from "./smart-image";

/** The cover photo of a new recipe: tap to take or choose one, uploaded straight away. */
export function PhotoField({
  value,
  onChange,
  onUploadingChange,
}: {
  value: UploadedImage | null;
  onChange: (image: UploadedImage | null) => void;
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [failed, setFailed] = useState(false);

  const upload = async (file: File) => {
    setUploading(true);
    onUploadingChange?.(true);
    setFailed(false);
    try {
      onChange(await uploadImage(file));
    } catch {
      setFailed(true);
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={uploading}
        aria-haspopup="dialog"
        className="group relative flex aspect-[16/9] w-full items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed border-shelf bg-card text-ink-soft transition-colors hover:border-basil"
      >
        {value ? (
          <>
            <SmartImage src={value.url} alt="" fill sizes="(min-width: 672px) 672px, 100vw" className="object-cover" />
            <span className="absolute end-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-card/90 px-3 py-1.5 text-sm font-semibold text-ink backdrop-blur">
              <CameraIcon className="size-4" />
              {uploading ? t.form.uploading : t.form.photoChange}
            </span>
          </>
        ) : (
          <span className="flex flex-col items-center gap-1 px-6 text-center">
            <span className="mb-1 flex size-14 items-center justify-center rounded-full bg-frost-deep text-ink transition-transform group-active:scale-95">
              <CameraIcon className="size-7" />
            </span>
            <span className="text-sm font-semibold text-ink">
              {uploading ? t.form.uploading : t.form.photoAdd}
            </span>
            <span className="text-xs">
              {t.form.photoHint} {t.common.optional}
            </span>
          </span>
        )}
        {uploading ? <span className="absolute inset-0 animate-pulse bg-card/40" /> : null}
      </button>
      {failed ? (
        <p role="alert" className="mt-2 text-sm text-tomato-ink">
          {t.photo.failed}
        </p>
      ) : null}
      <PhotoDrawer
        open={open}
        onClose={() => setOpen(false)}
        title={value ? t.form.photoChange : t.form.photoAdd}
        description={t.form.photoHint}
        hasPhoto={!!value}
        onFile={upload}
        onRemove={() => onChange(null)}
      />
    </div>
  );
}
