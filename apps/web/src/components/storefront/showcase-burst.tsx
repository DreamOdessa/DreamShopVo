import Image from "next/image";
import { useEffect, useRef } from "react";

import { drawDust } from "./strawberry-dust";
import { drawPour } from "./tea-pour";
import styles from "./category-showcase.module.css";

export function ShowcaseBurst({ kind }: { kind: "tea" | "powders" }) {
  const root = useRef<HTMLDivElement>(null);
  const tea = kind === "tea";
  useEffect(() => {
    const element = root.current;
    const canvas = element?.querySelector("canvas");
    const image = element?.querySelector("img");
    if (!element || !canvas || !image) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let ready = false;
    let disposed = false;
    function play() {
      if (!ready || disposed || !canvas || !image) return;
      cancelAnimationFrame(frame);
      const start = performance.now() + 150;
      const tick = (now: number) => {
        const t = motion.matches ? 1 : Math.min(1, Math.max(0, (now - start) / 760));
        if (tea) {
          if (t < 1) drawPour(canvas, t);
          image.style.opacity = String(Math.max(0, (t - .78) / .22));
          canvas.style.opacity = String(Math.min(1, (1 - t) / .17));
        } else {
          drawDust(canvas, t);
        }
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      tick(performance.now());
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      image.decode().catch(() => undefined).then(() => {
        ready = true;
        play();
      });
    });
    observer.observe(element);
    motion.addEventListener("change", play);
    return () => {
      disposed = true;
      observer.disconnect();
      motion.removeEventListener("change", play);
      cancelAnimationFrame(frame);
    };
  }, [tea]);

  return (
    <div ref={root} className={tea ? styles.pour : styles.dust} aria-hidden="true">
      <Image alt="" fill unoptimized loading="eager" src={tea ? "/showcase/mango-wave.webp" : "/showcase/strawberry-dust.webp"} />
      <canvas width={tea ? 1520 : 1600} height={760} />
    </div>
  );
}
