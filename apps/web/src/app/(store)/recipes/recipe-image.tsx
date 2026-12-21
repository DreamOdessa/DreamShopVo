import Image from "next/image";
import { Citrus, Coffee, Leaf } from "lucide-react";

import { publicMediaUrl } from "../../../lib/media-url";
import type { RecipeTone } from "../../../lib/recipe-menu";
import styles from "./recipe-menu.module.css";

const icons = { citrus: Citrus, tea: Coffee, leaf: Leaf };

export function RecipeImage({ photoKey, tone, detail = false }: { photoKey: string | null; tone: RecipeTone; detail?: boolean }) {
  const Icon = icons[tone];
  return (
    <div className={[styles.image, styles[tone], detail ? styles.detailImage : ""].join(" ")} aria-hidden="true">
      <Icon size={detail ? 76 : 54} strokeWidth={1.25} />
      {photoKey ? (
        <Image
          alt=""
          src={publicMediaUrl(photoKey)}
          fill
          preload={detail}
          unoptimized={process.env.NEXT_PUBLIC_E2E_MOCK === "1"}
          sizes={detail ? "(min-width: 62rem) 50vw, 100vw" : "(min-width: 65rem) 33vw, (min-width: 39rem) 50vw, 100vw"}
        />
      ) : null}
    </div>
  );
}
