import sharp from "sharp";

export const communityPhotoInputLimit = 3 * 1024 * 1024;
export const communityPhotoOutputLimit = 512 * 1024;
export const communityPhotoMime = ["image/jpeg", "image/png", "image/webp"];

export async function normalizeReviewPhoto(input: ArrayBuffer) {
  if (input.byteLength < 1 || input.byteLength > communityPhotoInputLimit) throw new Error("Invalid image size");
  const image = sharp(Buffer.from(input), { limitInputPixels: 20_000_000, failOn: "error" });
  const meta = await image.metadata();
  if (!meta.format || !["jpeg", "png", "webp"].includes(meta.format) || (meta.pages ?? 1) > 1) {
    throw new Error("Invalid image type");
  }
  // Re-encoding without metadata removes EXIF and location data.
  const result = await image.rotate().resize({ width: 900, height: 900, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 68 }).toBuffer();
  if (result.byteLength > communityPhotoOutputLimit) throw new Error("Processed image is too large");
  return Uint8Array.from(result);
}
