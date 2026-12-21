import { getApiUrl } from "./env";

export function publicMediaUrl(objectKey: string) {
  // The isolated browser fixture has no R2 service. Use bundled art for its two test photos.
  if (process.env.NEXT_PUBLIC_E2E_MOCK === "1") {
    if (objectKey === "test/syrup-0.webp") return "/showcase/orange/chips.webp";
    if (objectKey === "test/syrup-1.webp") return "/showcase/orange/chips-2.webp";
  }
  const encodedKey = objectKey.split("/").map(encodeURIComponent).join("/");

  return `${getApiUrl()}/media/${encodedKey}`;
}
