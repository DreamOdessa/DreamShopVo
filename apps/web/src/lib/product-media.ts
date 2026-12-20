/** A deleted first slot must not hide an otherwise valid product photo. */
export function firstProductPhoto<T>(
  images: readonly T[] | null | undefined,
  slot: (image: T) => number,
): T | undefined {
  let first: T | undefined;
  let firstSlot = Infinity;

  for (const image of images ?? []) {
    const order = slot(image);
    if (Number.isInteger(order) && order >= 0 && order <= 2 && order < firstSlot) {
      first = image;
      firstSlot = order;
    }
  }

  return first;
}
