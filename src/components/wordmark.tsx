import { Link } from "./link";

export function Wordmark({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2 font-display text-xl font-extrabold tracking-tight text-ink"
    >
      <span aria-hidden className="flex gap-0.5">
        <span className="size-2 rounded-full bg-basil" />
        <span className="size-2 rounded-full bg-basil/30" />
        <span className="size-2 rounded-full border-[1.5px] border-tomato" />
      </span>
      FoodAdviser
    </Link>
  );
}
