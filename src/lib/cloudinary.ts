import "server-only";
import { v2 as cloudinary } from "cloudinary";

const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
/** This project's upload preset; it decides the folder and any upload settings. */
const uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET || undefined;
/** Used only when no preset is configured. */
const FALLBACK_FOLDER = "food-adviser";

cloudinary.config({
  cloud_name: cloudName,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

/**
 * Parameters for one signed browser upload. The browser must send exactly these
 * (plus the file), or Cloudinary rejects the signature.
 *
 * - The folder comes from the upload preset, so we don't send `folder`:
 *   it would override the preset's folder.
 * - The public id is chosen here and contains the user id, so the server can
 *   later confirm the photo belongs to whoever saves or deletes it.
 */
export function signUpload(userId: string) {
  const params: Record<string, string | number> = {
    timestamp: Math.round(Date.now() / 1000),
    public_id: `users/${userId}/${crypto.randomUUID()}`,
  };
  if (uploadPreset) params.upload_preset = uploadPreset;
  else params.folder = FALLBACK_FOLDER;

  const signature = cloudinary.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET!);
  return {
    cloudName: cloudName!,
    apiKey: process.env.CLOUDINARY_API_KEY!,
    params,
    signature,
  };
}

/**
 * True when the asset was uploaded by this user to our Cloudinary account.
 * The id may carry a folder prefix, depending on the account's folder mode and preset.
 */
export function isOwnUpload(userId: string, publicId: string, url: string) {
  const owned = new RegExp(
    `(^|/)users/${escapeRegExp(userId)}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`,
  );
  return (
    owned.test(publicId) && url.startsWith(`https://res.cloudinary.com/${cloudName}/image/upload/`)
  );
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function destroyImage(publicId: string) {
  await cloudinary.uploader.destroy(publicId, { invalidate: true });
}
