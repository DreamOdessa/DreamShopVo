/** Next can provide an encoded path segment on the deployed route but a decoded
 * one to metadata. Keep both paths on the same catalog cache key. */
export function catalogRouteSlug(segment: string): string {
  try {
    const decoded = decodeURIComponent(segment);
    return decoded && !/[\\/\u0000-\u001f\u007f]/.test(decoded) ? decoded : segment;
  } catch {
    return segment;
  }
}
