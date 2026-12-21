export type CategoryComposition = "chips" | "powders" | "sweets" | "syrups" | "flowers" | "tea" | "garnish" | "catalog";

export function categoryComposition(slug: string): CategoryComposition {
  switch (slug) {
    case "chips": case "fruit-chips": return "chips";
    case "powder": case "fruit-powders": case "pudry": return "powders";
    case "sweets": case "solodoshchi": case "solodoshhi": return "sweets";
    case "syrups": case "syropy": return "syrups";
    case "dried-flowers": case "sukhotsvity": return "flowers";
    case "natural-cha": case "natural-teas": case "tea": case "herbal-tea": return "tea";
    case "decorations": case "cocktail-decorations": case "dlia-kokteiliv": return "garnish";
    default: return "catalog";
  }
}

// Decorative category icons, not product pictures. Reuse the motif for
// surrounding accents without network requests or image decoding.
export function CategoryShowcaseArt({ composition, accent = false }: { composition: CategoryComposition; accent?: boolean }) {
  let shape;
  switch (composition) {
    case "chips":
      shape = <><circle cx="48" cy="48" r="33" fill="currentColor" fillOpacity=".15" /><path d="M48 16v64M16 48h64M25 25l46 46M25 71l46-46" /></>;
      break;
    case "powders":
      shape = accent ? <><circle cx="30" cy="61" r="6" /><circle cx="65" cy="48" r="10" /><circle cx="48" cy="24" r="4" /></> : <><path d="M29 32v-9h38v9l7 12v28a8 8 0 0 1-8 8H30a8 8 0 0 1-8-8V44zM25 51h46M25 66h46" /><path d="M32 23v-5h32v5" /></>;
      break;
    case "sweets":
      shape = <><path d="M30 36 14 26l4 22-4 22 16-10m36-24 16-10-4 22 4 22-16-10" /><rect x="29" y="29" width="38" height="38" rx="19" fill="currentColor" fillOpacity=".14" /><path d="M39 49c4-12 14-12 20 0" /></>;
      break;
    case "syrups":
      shape = accent ? <path d="M48 18C37 36 29 46 29 58a19 19 0 0 0 38 0c0-12-8-22-19-40Z" fill="currentColor" fillOpacity=".14" /> : <><path d="M41 17h14v17l11 12v27a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8V46l11-12zm0 10h14M30 51h36M30 66h36" /><path d="M42 60h12" /></>;
      break;
    case "flowers":
      shape = <><path d="M48 45c-10-22 9-30 15-18s-4 18-15 21c23-8 30 9 18 15s-19-4-21-13c6 21-11 30-17 17s5-19 15-19c-22 8-30-10-16-16s19 5 21 13Z" fill="currentColor" fillOpacity=".13" /><circle cx="47" cy="48" r="4" /></>;
      break;
    case "tea":
      shape = accent ? <><path d="M23 69C15 43 32 22 74 23c1 36-17 54-48 50m-8 6 44-44" fill="currentColor" fillOpacity=".1" /></> : <><path d="M22 43h43v12a22 22 0 0 1-43 0zM65 46h6a9 9 0 0 1 0 18h-9M15 81h62M38 33c-8-8 5-9 1-17m13 17c-8-8 5-9 1-17" /></>;
      break;
    case "garnish":
      shape = accent ? <path d="m48 16 7 24 25 8-25 8-7 24-7-24-25-8 25-8Z" fill="currentColor" fillOpacity=".12" /> : <><path d="M18 32h60L48 61zm30 29v19m-16 0h32M31 43h34" /><path d="M64 32a10 10 0 1 1 17 9M71 32l8-12" /></>;
      break;
    default:
      shape = <><path d="m48 17 29 17v30L48 81 19 64V34zm0 34v30M19 34l29 17 29-17M33 26l31 18" /><path d="m28 60 9 6" /></>;
  }

  return (
    <svg aria-hidden="true" fill="none" focusable="false" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={accent ? 2 : 3} viewBox="0 0 96 96">
      {shape}
    </svg>
  );
}
