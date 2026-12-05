import { SmartImage } from "./smart-image";

/** Profile photo, or the first letter of the name on basil. */
export function Avatar({
  name,
  image,
  size,
  className = "",
}: {
  name: string | null;
  image: string | null;
  size: number;
  className?: string;
}) {
  const initial = (name ?? "?").trim().charAt(0).toUpperCase() || "?";
  return (
    <span
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-basil-pale font-display font-bold text-basil-deep ${className}`}
    >
      {image ? (
        <SmartImage src={image} alt="" fill sizes={`${size}px`} className="object-cover" />
      ) : (
        initial
      )}
    </span>
  );
}
