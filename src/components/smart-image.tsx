"use client";

import Image, { type ImageLoaderProps, type ImageProps } from "next/image";

const CLOUDINARY = "https://res.cloudinary.com/";

/** Let Cloudinary resize + pick the best format instead of the Next.js optimiser. */
function cloudinaryLoader({ src, width, quality }: ImageLoaderProps) {
  return src.replace(
    "/image/upload/",
    `/image/upload/f_auto,q_${quality ?? "auto"},c_limit,w_${width}/`,
  );
}

type Props = Omit<ImageProps, "src"> & { src: string };

export function SmartImage({ src, alt, ...props }: Props) {
  const isCloudinary = src.startsWith(CLOUDINARY);
  return <Image src={src} alt={alt} loader={isCloudinary ? cloudinaryLoader : undefined} {...props} />;
}

/** Shown when a recipe has no picture. */
export function ImageFallback({ title, className = "" }: { title: string; className?: string }) {
  return (
    <div
      aria-hidden
      className={`flex items-center justify-center bg-basil-pale font-display text-4xl font-bold text-basil-deep/60 ${className}`}
    >
      {title.trim().charAt(0).toUpperCase()}
    </div>
  );
}
