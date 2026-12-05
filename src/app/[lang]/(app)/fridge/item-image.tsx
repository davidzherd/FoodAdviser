import Image from "next/image";
import { SmartImage } from "@/components/smart-image";
import type { CatalogIngredient } from "@/lib/data";

/** An ingredient's picture: the user's own photo, TheMealDB's cut-out, or a plain disc. */
export function ItemImage({
  item,
  small = false,
}: {
  item: Pick<CatalogIngredient, "imageUrl" | "isMine">;
  /** 40px instead of 48–56px, for list rows. */
  small?: boolean;
}) {
  const size = small ? "size-10" : "size-12 md:size-14";
  if (item.imageUrl && item.isMine) {
    return (
      <span className={`relative ${size} shrink-0 overflow-hidden rounded-xl`}>
        <SmartImage
          src={item.imageUrl}
          alt=""
          fill
          sizes="56px"
          className="object-cover"
        />
      </span>
    );
  }
  if (item.imageUrl) {
    return (
      <Image
        src={item.imageUrl}
        alt=""
        width={56}
        height={56}
        unoptimized
        loading="lazy"
        className={`${size} shrink-0 object-contain`}
      />
    );
  }
  return <span className={`${size} shrink-0 rounded-full bg-frost`} />;
}

/** One emoji per ingredient group, for the category carousel. */
export const CATEGORY_EMOJI: Record<string, string> = {
  all: "🧺",
  Vegetables: "🥕",
  Fruit: "🍎",
  "Meat & fish": "🍗",
  "Dairy & eggs": "🧀",
  "Grains & bread": "🍞",
  "Herbs & spices": "🌿",
  Pantry: "🥫",
  Other: "🍽️",
};
