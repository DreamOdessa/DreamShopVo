"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Props = { name: string; slug: string };

const transitionClass = "dreamshop-product-transition";
const transitionName = "dreamshop-catalog-photo";

export function ProductCardLink({ name, slug }: Props) {
  const anchor = useRef<HTMLAnchorElement>(null);
  const router = useRouter();
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(true); }, []);
  const href = `/product/${encodeURIComponent(slug)}`;

  return <Link data-transition-ready={ready ? "true" : undefined} href={href} ref={anchor} onNavigate={(event) => {
    const root = document.documentElement;
    const source = anchor.current?.closest("article")?.querySelector<HTMLElement>(".product-card-media");
    if (!source?.querySelector("img") || !document.startViewTransition ||
        root.classList.contains(transitionClass) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    event.preventDefault();
    let destination: HTMLElement | undefined;
    let navigated = false;
    const navigate = () => {
      if (navigated) return;
      navigated = true;
      router.push(href);
    };
    const clear = () => {
      root.classList.remove(transitionClass);
      source.style.removeProperty("view-transition-name");
      destination?.style.removeProperty("view-transition-name");
    };

    root.classList.add(transitionClass);
    source.style.viewTransitionName = transitionName;
    try {
      const transition = document.startViewTransition(() => new Promise<void>((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          clearTimeout(limit);
          observer.disconnect();
          resolve();
        };
        const findDestination = () => {
          destination = Array.from(document.querySelectorAll<HTMLElement>("[data-product-hero]"))
            .find((node) => node.dataset.productHero === slug);
          if (!destination) return;
          source.style.removeProperty("view-transition-name");
          destination.style.viewTransitionName = transitionName;
          finish();
        };
        const observer = new MutationObserver(findDestination);
        const limit = window.setTimeout(finish, 600);
        observer.observe(document.body, { subtree: true, childList: true });
        navigate();
        findDestination();
      }));
      void transition.ready.catch(() => {});
      void transition.finished.then(clear, () => { clear(); navigate(); });
    } catch {
      clear();
      navigate();
    }
  }}>{name}</Link>;
}
