"use client";

import { useOptimistic, useState, useSyncExternalStore, useTransition } from "react";
import {
  deleteRecipe,
  resetShareLink,
  setRecipeVisibility,
  updateRecipePhoto,
} from "@/app/actions";
import { Drawer, DrawerMenu, DrawerOptions, DrawerSection } from "@/components/drawer";
import {
  CameraIcon,
  GlobeIcon,
  LinkIcon,
  LockIcon,
  PencilIcon,
  RefreshIcon,
  ShareIcon,
  TrashIcon,
} from "@/components/icons";
import { Link } from "@/components/link";
import { ConfirmDrawer, PhotoDrawer } from "@/components/pickers";
import { fieldClass } from "@/components/styles";
import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/client";
import { uploadImage } from "@/lib/upload-client";

const pill =
  "inline-flex items-center gap-2 rounded-full border border-shelf bg-card px-4 py-2.5 text-sm font-semibold transition-colors hover:border-ink/30 disabled:opacity-60";

/** Round icon-only button; the label is for screen readers and the hover tooltip. */
const iconButton =
  "inline-flex size-11 items-center justify-center rounded-full border border-shelf bg-card text-ink transition-[colors,transform] hover:border-ink/30 active:scale-95 disabled:opacity-60";

export function DeleteRecipeButton({ recipeId, title }: { recipeId: string; title: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <button
        type="button"
        disabled={pending}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-tomato-ink hover:bg-tomato-pale disabled:opacity-60"
      >
        <TrashIcon className="size-4" />
        {pending ? t.recipe.deleting : t.recipe.delete}
      </button>
      <ConfirmDrawer
        open={open}
        onClose={() => setOpen(false)}
        title={t.recipe.deleteTitle}
        description={fmt(t.recipe.deleteBody, { title })}
        icon={<TrashIcon className="size-6 text-tomato-ink" />}
        confirmLabel={t.recipe.delete}
        confirmIcon={<TrashIcon />}
        onConfirm={() => startTransition(() => deleteRecipe(recipeId))}
      />
    </>
  );
}

/** Owner-only: add, replace or remove the photo on the recipe's hero image. */
export function RecipePhotoButton({
  recipeId,
  title,
  hasPhoto,
}: {
  recipeId: string;
  title: string;
  hasPhoto: boolean;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  const upload = (file: File) => {
    setFailed(false);
    startTransition(async () => {
      try {
        await updateRecipePhoto(recipeId, await uploadImage(file));
      } catch {
        setFailed(true);
      }
    });
  };

  return (
    <>
      <div className="absolute end-3 bottom-3 flex flex-col items-end gap-2">
        {failed ? (
          <p role="alert" className="rounded-full bg-tomato-pale px-3 py-1 text-xs font-semibold text-tomato-ink">
            {t.photo.failed}
          </p>
        ) : null}
        <button
          type="button"
          onClick={() => setOpen(true)}
          disabled={pending}
          aria-haspopup="dialog"
          className="inline-flex items-center gap-1.5 rounded-full bg-card/90 px-3.5 py-2 text-sm font-semibold text-ink shadow-lg shadow-shade/10 backdrop-blur transition-transform active:scale-95 disabled:opacity-70"
        >
          <CameraIcon className="size-4" />
          {pending ? t.form.uploading : hasPhoto ? t.recipe.changePhoto : t.recipe.addPhoto}
        </button>
      </div>
      <PhotoDrawer
        open={open}
        onClose={() => setOpen(false)}
        title={hasPhoto ? t.recipe.changePhoto : t.recipe.addPhoto}
        description={title}
        hasPhoto={hasPhoto}
        onFile={upload}
        onRemove={() => startTransition(() => updateRecipePhoto(recipeId, null))}
      />
    </>
  );
}

export function EditRecipeLink({ recipeId }: { recipeId: string }) {
  const { t } = useI18n();
  return (
    <Link href={`/recipes/${recipeId}/edit`} className={pill}>
      <PencilIcon className="size-4" /> {t.recipe.edit}
    </Link>
  );
}

const subscribeNoop = () => () => {};

/**
 * Send the recipe's link with any app (the phone's share sheet) or copy it. The author
 * also chooses who can see the recipe here, and can replace the link.
 */
export function ShareRecipeButton({
  recipeId,
  title,
  owner,
}: {
  recipeId: string;
  title: string;
  /** Only for the author: their link carries the secret token. */
  owner?: { isPublic: boolean; shareToken: string };
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState(owner?.shareToken);
  const [copied, setCopied] = useState(false);
  // Shown when the browser won't let us write to the clipboard: copy it by hand.
  const [manualLink, setManualLink] = useState<string | null>(null);
  const [isPublic, setOptimisticPublic] = useOptimistic(owner?.isPublic ?? true);
  const [pending, startTransition] = useTransition();
  const canShare = useSyncExternalStore(
    subscribeNoop,
    () => typeof navigator.share === "function",
    () => false,
  );

  // No language prefix: whoever opens it gets the app in their own language.
  const link = () => `${window.location.origin}/recipes/${recipeId}${token ? `?share=${token}` : ""}`;

  const send = async () => {
    try {
      await navigator.share({ title, text: fmt(t.share.message, { title }), url: link() });
    } catch {
      // Closed the share sheet.
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link());
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setManualLink(link());
    }
  };

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={t.share.button}
        title={t.share.button}
        onClick={() => setOpen(true)}
        className={iconButton}
      >
        <ShareIcon className="size-5" />
      </button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title={t.share.title}
        description={
          owner
            ? isPublic
              ? t.share.publicNote
              : t.share.privateNote
            : t.share.everyoneNote
        }
        icon={<ShareIcon className="size-6" />}
      >
        {owner ? (
          <DrawerSection title={t.share.whoCanSee}>
            <DrawerOptions
              label={t.share.whoCanSee}
              value={isPublic ? "public" : "private"}
              onSelect={(value) =>
                startTransition(async () => {
                  setOptimisticPublic(value === "public");
                  await setRecipeVisibility(recipeId, value === "public");
                })
              }
              options={[
                {
                  value: "private",
                  label: t.share.private,
                  hint: t.share.privateHint,
                  icon: <LockIcon className="size-5" />,
                },
                {
                  value: "public",
                  label: t.share.public,
                  hint: t.share.publicHint,
                  icon: <GlobeIcon className="size-5" />,
                },
              ]}
            />
          </DrawerSection>
        ) : null}
        <DrawerSection title={owner ? t.share.sendLink : undefined}>
          <DrawerMenu
            items={[
              ...(canShare
                ? [{ label: t.share.sendWith, icon: <ShareIcon className="size-5" />, onClick: send }]
                : []),
              {
                label: copied ? t.share.copied : t.share.copyLink,
                icon: <LinkIcon className="size-5" />,
                onClick: copy,
              },
            ]}
          />
          {manualLink ? (
            <input
              readOnly
              value={manualLink}
              aria-label={t.share.linkField}
              dir="ltr"
              autoFocus
              onFocus={(e) => e.currentTarget.select()}
              className={`${fieldClass} mt-2 font-mono text-xs`}
            />
          ) : null}
        </DrawerSection>
        {owner ? (
          <DrawerSection>
            <DrawerMenu
              items={[
                {
                  label: t.share.newLink,
                  icon: <RefreshIcon className="size-5" />,
                  disabled: pending,
                  onClick: () =>
                    startTransition(async () => {
                      setToken(await resetShareLink(recipeId));
                      setCopied(false);
                      setManualLink(null);
                    }),
                },
              ]}
            />
            <p className="mt-2 px-1 text-sm text-ink-soft">{t.share.newLinkHint}</p>
          </DrawerSection>
        ) : null}
      </Drawer>
    </>
  );
}
