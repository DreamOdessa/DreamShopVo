import { describe, expect, it } from "vitest";

import { catalogRouteSlug } from "./catalog-route-slug";

describe("catalog route slugs", () => {
  it("passes one catalog key to the lookup for Cyrillic path spellings", () => {
    expect(catalogRouteSlug("syrup-жасмин")).toBe("syrup-жасмин");
    expect(catalogRouteSlug(encodeURIComponent("syrup-жасмин"))).toBe("syrup-жасмин");
    expect(catalogRouteSlug("mango")).toBe("mango");
  });

  it("does not reinterpret escaped separators or throw on malformed escapes", () => {
    for (const segment of ["chips%2Ftest", "chips%5Ctest", "%00", "%GG"]) {
      expect(catalogRouteSlug(segment)).toBe(segment);
    }
  });
});
