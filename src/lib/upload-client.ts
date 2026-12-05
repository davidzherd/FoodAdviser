import { getUploadSignature } from "@/app/actions";

export type UploadedImage = {
  publicId: string;
  url: string;
  width: number | null;
  height: number | null;
};

/** Phone photos are huge; shrink before upload to save data and stay under Cloudinary limits. */
async function downscale(file: File, max = 2000): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 3_000_000) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise((resolve) =>
      canvas.toBlob((b) => resolve(b ?? file), "image/jpeg", 0.85),
    );
  } catch {
    // e.g. HEIC on browsers that can't decode it — Cloudinary accepts the original.
    return file;
  }
}

/** Signed direct upload from the browser to Cloudinary (the file never passes through our server). */
export async function uploadImage(file: File): Promise<UploadedImage> {
  const [blob, sig] = await Promise.all([downscale(file), getUploadSignature()]);
  const body = new FormData();
  body.append("file", blob);
  body.append("api_key", sig.apiKey);
  body.append("signature", sig.signature);
  for (const [key, value] of Object.entries(sig.params)) body.append(key, String(value));

  const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, {
    method: "POST",
    body,
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message ?? "Upload failed");
  return {
    publicId: json.public_id,
    url: json.secure_url,
    width: json.width ?? null,
    height: json.height ?? null,
  };
}
