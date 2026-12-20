import { describe, expect, it } from "vitest";

import { firstProductPhoto } from "./product-media";

describe("firstProductPhoto", () => {
  const main = { objectKey: "main.webp", sortOrder: 0 };
  const second = { objectKey: "second.webp", sortOrder: 1 };
  const third = { objectKey: "third.webp", sortOrder: 2 };
  const slot = ({ sortOrder }: typeof main) => sortOrder;

  it("selects the lowest available slot regardless of database ordering", () => {
    expect(firstProductPhoto([third, main, second], slot)).toBe(main);
    expect(firstProductPhoto([third, second], slot)).toBe(second);
  });

  it("keeps the missing-photo placeholder for a truly empty or invalid gallery", () => {
    expect(firstProductPhoto(null, slot)).toBeUndefined();
    expect(firstProductPhoto([{ ...main, sortOrder: -1 }, { ...third, sortOrder: 3 }], slot))
      .toBeUndefined();
  });
});
