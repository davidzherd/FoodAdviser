"use client";

import { useRef, useState, useTransition } from "react";
import { createRecipe, updateRecipe } from "@/app/actions";
import { GlobeIcon, LockIcon, PlusIcon, TagIcon, UsersIcon, XIcon } from "@/components/icons";
import { IngredientPicker, type PickerIngredient } from "@/components/ingredient-picker";
import { PhotoField } from "@/components/photo-field";
import { SelectField } from "@/components/pickers";
import { fieldClass, labelClass } from "@/components/styles";
import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/client";
import type { RecipeDraft } from "@/lib/data";
import type { UploadedImage } from "@/lib/upload-client";

type Row = { key: number; name: string; measure: string };

const CATEGORIES = [
  "Breakfast",
  "Starter",
  "Side",
  "Main",
  "Pasta",
  "Vegetarian",
  "Vegan",
  "Seafood",
  "Dessert",
  "Snack",
] as const;
type Category = (typeof CATEGORIES)[number] | "";

const SERVINGS = Array.from({ length: 12 }, (_, i) => String(i + 1));

const emptyRows = [
  { name: "", measure: "" },
  { name: "", measure: "" },
];

/** New recipe, or with `initial`, edit one of the user's own recipes. */
export function RecipeForm({
  catalog,
  initial,
}: {
  catalog: PickerIngredient[];
  initial?: RecipeDraft;
}) {
  const { t } = useI18n();
  const startRows = initial?.ingredients.length ? initial.ingredients : emptyRows;
  const nextKey = useRef(startRows.length + 1);
  const [rows, setRows] = useState<Row[]>(() => startRows.map((r, i) => ({ key: i + 1, ...r })));
  const [steps, setSteps] = useState<string[]>(initial?.steps.length ? initial.steps : [""]);
  const [category, setCategory] = useState<Category>((initial?.category ?? "") as Category);
  const [servings, setServings] = useState<string | null>(
    initial?.servings ? String(initial.servings) : null,
  );
  const [isPublic, setIsPublic] = useState(initial?.isPublic ?? false);
  const [image, setImage] = useState<UploadedImage | null>(initial?.image ?? null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const addRow = () => setRows((r) => [...r, { key: nextKey.current++, name: "", measure: "" }]);
  const updateRow = (key: number, patch: Partial<Row>) =>
    setRows((r) => r.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const removeRow = (key: number) => setRows((r) => r.filter((row) => row.key !== key));

  const submit = (form: FormData) => {
    setError(null);
    startTransition(async () => {
      const input = {
        title: String(form.get("title") ?? ""),
        description: String(form.get("description") ?? "") || undefined,
        category: category || undefined,
        cuisine: String(form.get("cuisine") ?? "") || undefined,
        servings: servings ? Number(servings) : undefined,
        ingredients: rows
          .filter((r) => r.name.trim())
          .map((r) => ({ name: r.name, measure: r.measure || undefined })),
        steps: steps.map((s) => s.trim()).filter(Boolean),
        image,
        isPublic,
      };
      const result = initial ? await updateRecipe(initial.id, input) : await createRecipe(input);
      if (result?.error) setError(t.form.errors[result.error]);
    });
  };

  return (
    <form action={submit} className="space-y-8">
      <PhotoField value={image} onChange={setImage} onUploadingChange={setUploading} />

      <div className="space-y-4">
        <div>
          <label htmlFor="title" className={labelClass}>
            {t.form.name}
          </label>
          <input
            id="title"
            name="title"
            required
            minLength={2}
            maxLength={120}
            defaultValue={initial?.title}
            placeholder={t.form.namePlaceholder}
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor="description" className={labelClass}>
            {t.form.description} <span className="font-normal text-ink-soft">{t.common.optional}</span>
          </label>
          <textarea
            id="description"
            name="description"
            rows={2}
            maxLength={500}
            defaultValue={initial?.description}
            className={fieldClass}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="category" className={labelClass}>
              {t.form.type}
            </label>
            <SelectField
              id="category"
              label={t.form.type}
              title={t.form.chooseType}
              icon={<TagIcon className="size-6" />}
              placeholder="—"
              value={category}
              onChange={setCategory}
              options={[
                { value: "" as Category, label: t.form.noType },
                ...CATEGORIES.map((c) => ({ value: c as Category, label: t.form.types[c] })),
              ]}
            />
          </div>
          <div>
            <label htmlFor="servings" className={labelClass}>
              {t.form.serves}
            </label>
            <SelectField
              id="servings"
              label={t.form.serves}
              icon={<UsersIcon className="size-6" />}
              placeholder="—"
              value={servings}
              onChange={setServings}
              options={SERVINGS.map((n) => ({ value: n, label: n }))}
            />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label htmlFor="cuisine" className={labelClass}>
              {t.form.cuisine}
            </label>
            <input
              id="cuisine"
              name="cuisine"
              maxLength={40}
              defaultValue={initial?.cuisine}
              placeholder={t.form.cuisinePlaceholder}
              className={fieldClass}
            />
          </div>
        </div>
      </div>

      <fieldset>
        <legend className="font-display text-xl font-bold">{t.form.ingredients}</legend>
        <ul className="mt-3 space-y-2">
          {rows.map((row, i) => (
            <li key={row.key} className="flex gap-2">
              <IngredientPicker
                catalog={catalog}
                label={fmt(t.form.ingredientN, { n: i + 1 })}
                value={row.name}
                onChange={(name) => updateRow(row.key, { name })}
                className="min-w-0 flex-[2]"
              />
              <input
                aria-label={fmt(t.form.amountN, { n: i + 1 })}
                value={row.measure}
                onChange={(e) => updateRow(row.key, { measure: e.target.value })}
                placeholder={t.form.amount}
                className={`${fieldClass} min-w-0 flex-1 font-mono text-sm`}
              />
              <button
                type="button"
                onClick={() => removeRow(row.key)}
                aria-label={fmt(t.form.removeIngredient, { n: i + 1 })}
                disabled={rows.length === 1}
                className="shrink-0 rounded-xl px-2 text-ink-soft hover:bg-card disabled:opacity-30"
              >
                <XIcon className="size-5" />
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={addRow}
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-basil-deep"
        >
          <PlusIcon className="size-4" /> {t.form.addIngredient}
        </button>
      </fieldset>

      <fieldset>
        <legend className="font-display text-xl font-bold">{t.form.method}</legend>
        <ol className="mt-3 space-y-2">
          {steps.map((step, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-2.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-xs text-frost">
                {i + 1}
              </span>
              <textarea
                aria-label={fmt(t.form.stepN, { n: i + 1 })}
                value={step}
                onChange={(e) => setSteps((s) => s.map((v, j) => (j === i ? e.target.value : v)))}
                rows={2}
                placeholder={i === 0 ? t.form.stepPlaceholder : ""}
                className={`${fieldClass} flex-1`}
              />
              <button
                type="button"
                onClick={() => setSteps((s) => s.filter((_, j) => j !== i))}
                aria-label={fmt(t.form.removeStep, { n: i + 1 })}
                disabled={steps.length === 1}
                className="shrink-0 self-start rounded-xl px-2 pt-3 text-ink-soft hover:bg-card disabled:opacity-30"
              >
                <XIcon className="size-5" />
              </button>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={() => setSteps((s) => [...s, ""])}
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-basil-deep"
        >
          <PlusIcon className="size-4" /> {t.form.addStep}
        </button>
      </fieldset>

      <fieldset>
        <legend className="font-display text-xl font-bold">{t.form.visibility}</legend>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {(
            [
              { value: false, icon: LockIcon, label: t.form.private, hint: t.form.privateHint },
              { value: true, icon: GlobeIcon, label: t.form.public, hint: t.form.publicHint },
            ] as const
          ).map((option) => (
            <label
              key={String(option.value)}
              className="flex cursor-pointer gap-3 rounded-2xl border-2 border-shelf bg-card p-4 transition-colors has-checked:border-basil has-checked:bg-basil-pale/40 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-basil"
            >
              <input
                type="radio"
                name="visibility"
                value={option.value ? "public" : "private"}
                checked={isPublic === option.value}
                onChange={() => setIsPublic(option.value)}
                className="sr-only"
              />
              <option.icon className="mt-0.5 size-5 shrink-0 text-basil-deep" />
              <span>
                <span className="block font-semibold">{option.label}</span>
                <span className="mt-0.5 block text-sm text-ink-soft">{option.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {error ? (
        <p role="alert" className="rounded-xl bg-tomato-pale px-4 py-3 text-sm text-tomato-ink">
          {error}
        </p>
      ) : null}

      <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6">
        <button
          type="submit"
          disabled={pending || uploading}
          className="w-full rounded-full bg-basil py-4 text-base font-bold text-on-basil shadow-lg shadow-basil/25 transition-colors hover:bg-basil-deep disabled:opacity-60"
        >
          {pending ? t.form.saving : initial ? t.form.saveChanges : t.form.save}
        </button>
      </div>
    </form>
  );
}
