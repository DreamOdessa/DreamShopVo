"use client";

import { useEffect, useRef, type ComponentPropsWithoutRef } from "react";

export function HomeAnchorTarget({ id, ...props }: ComponentPropsWithoutRef<"section"> & { id: string }) {
  const target = useRef<HTMLElement>(null);

  useEffect(() => {
    // An early hero click may set the hash before its streamed section exists.
    if (window.location.hash === `#${id}`) {
      target.current?.scrollIntoView({ block: "start" });
    }
  }, [id]);

  return <section id={id} ref={target} {...props} />;
}
