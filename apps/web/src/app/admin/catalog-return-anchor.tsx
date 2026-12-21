"use client";

import { useEffect } from "react";

export function CatalogReturnAnchor() {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!/^(?:product|category)-[0-9a-f-]{36}$/i.test(id)) return;
    // Next may finish its route scroll after the first frame on a streamed page.
    let nextFrame = 0;
    const frame = requestAnimationFrame(() => {
      nextFrame = requestAnimationFrame(() => {
        document.getElementById(id)?.scrollIntoView({ block: "center", behavior: "instant" });
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(nextFrame);
    };
  }, []);
  return null;
}
