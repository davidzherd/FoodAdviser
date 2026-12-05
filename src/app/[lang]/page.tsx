import { Suspense } from "react";
import { ArrowRightIcon } from "@/components/icons";
import { DotLegend, IngredientDots } from "@/components/ingredient-dots";
import { Link } from "@/components/link";
import { buttonClass } from "@/components/styles";
import { PublicHeader } from "@/components/public-header";
import type { Dictionary } from "@/i18n/dictionaries";
import { getDictionary } from "@/i18n/server";
import { getCurrentUser } from "@/lib/dal";

function demo(d: Dictionary["landing"]["demo"]) {
  const fridge = [d.eggs, d.spinach, d.feta, d.onion, d.lemon, d.yogurt];
  const meals = [
    {
      title: d.omelette,
      items: [
        { name: d.eggs, have: true, staple: false },
        { name: d.spinach, have: true, staple: false },
        { name: d.feta, have: true, staple: false },
        { name: d.onion, have: true, staple: false },
        { name: d.butter, have: false, staple: false },
        { name: d.salt, have: false, staple: true },
        { name: d.pepper, have: false, staple: true },
      ],
      note: d.omeletteMissing,
    },
    {
      title: d.spanakopita,
      items: [
        { name: d.spinach, have: true, staple: false },
        { name: d.feta, have: true, staple: false },
        { name: d.eggs, have: true, staple: false },
        { name: d.onion, have: true, staple: false },
        { name: d.filo, have: false, staple: false },
        { name: d.dill, have: false, staple: false },
        { name: d.oliveOil, have: false, staple: true },
      ],
      note: d.spanakopitaMissing,
    },
  ];
  return { fridge, meals };
}

export default async function Home() {
  const { t } = await getDictionary();
  const { fridge, meals } = demo(t.landing.demo);

  return (
    <div className="flex flex-1 flex-col">
      <PublicHeader />

      <main id="main" className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 pt-6 pb-16 md:grid-cols-[1.1fr_1fr] md:gap-16 md:px-6 md:pt-12">
        <section>
          <h1 className="font-display text-[2.75rem] leading-[0.95] font-extrabold tracking-tight text-balance sm:text-6xl lg:text-7xl">
            {t.landing.headline}
          </h1>
          <p className="mt-5 max-w-md text-lg text-ink-soft">{t.landing.lead}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Suspense fallback={<StartButton href="/register" label={t.landing.getStarted} />}>
              <PrimaryCta t={t} />
            </Suspense>
          </div>
        </section>

        <section aria-label={t.landing.example} className="relative">
          <div className="rounded-[2rem] border border-shelf bg-card p-5 shadow-2xl shadow-shade/10 md:p-6">
            <p className="text-xs font-semibold tracking-wider text-ink-soft uppercase">
              {t.landing.inYourFridge}
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {fridge.map((item) => (
                <li
                  key={item}
                  className="rounded-full bg-basil-pale px-3 py-1.5 text-sm font-medium text-basil-deep"
                >
                  {item}
                </li>
              ))}
            </ul>

            <p className="mt-6 text-xs font-semibold tracking-wider text-ink-soft uppercase">
              {t.landing.youCanMake}
            </p>
            <ul className="mt-3 space-y-3">
              {meals.map((meal) => (
                <li key={meal.title} className="rounded-2xl bg-frost p-4">
                  <p className="font-display text-lg font-bold">{meal.title}</p>
                  <div className="mt-2">
                    <IngredientDots items={meal.items} />
                  </div>
                  <p className="mt-2 text-sm text-tomato-ink">{meal.note}</p>
                </li>
              ))}
            </ul>
            <DotLegend className="mt-5" />
          </div>
        </section>
      </main>
    </div>
  );
}

function StartButton({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className={`${buttonClass.primary} px-7 py-4 text-base`}>
      {label}
      <ArrowRightIcon className="size-5 rtl:-scale-x-100" />
    </Link>
  );
}

async function PrimaryCta({ t }: { t: Dictionary }) {
  const user = await getCurrentUser();
  return user ? (
    <StartButton href="/fridge" label={t.landing.openFridge} />
  ) : (
    <>
      <StartButton href="/register" label={t.landing.getStarted} />
      <Link
        href="/signin"
        className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-basil-deep underline-offset-4 hover:underline"
      >
        {t.landing.haveAccount}
      </Link>
    </>
  );
}
