import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { communityPhotoInputLimit, normalizeReviewPhoto } from "./photo";

describe("customer review photos", () => {
  it("converts to a bounded WebP and drops source metadata", async () => {
    const input = await sharp({ create: {
      width: 1200, height: 600, channels: 3, background: "#eeb857",
    } }).withExif({ IFD0: { Artist: "non-public test value" } }).jpeg().toBuffer();
    expect((await sharp(input).metadata()).exif).toBeDefined();
    const output = await normalizeReviewPhoto(Uint8Array.from(input).buffer);
    const meta = await sharp(output).metadata();
    expect(meta).toMatchObject({ format: "webp", width: 900, height: 450 });
    expect(meta.exif).toBeUndefined();
  });
  it("rejects non-raster content and an oversized payload", async () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"></svg>');
    await expect(normalizeReviewPhoto(svg.buffer)).rejects.toThrow();
    await expect(normalizeReviewPhoto(new ArrayBuffer(communityPhotoInputLimit + 1))).rejects.toThrow();
  });
});
