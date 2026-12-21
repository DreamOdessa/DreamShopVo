export const HOME_APPEARANCE_KEY = "home.appearance.v1";
export const HOME_APPEARANCE_TAG = "dreamshop-home-appearance";

export const homeSections = ["quick", "showcase", "popular", "announcement"] as const;
export type HomeSection = typeof homeSections[number];
export type ShowableHomeSection = Exclude<HomeSection, "announcement">;
export type HomeAppearance = {
  eyebrow: string;
  title: string;
  description: string;
  announcement: string;
  announcementLink: "/catalog" | "/delivery" | "";
  order: HomeSection[];
  hidden: ShowableHomeSection[];
};

export const homeSectionNames: Record<HomeSection, string> = {
  quick: "Швидкий пошук і категорії",
  showcase: "Анімована вітрина",
  popular: "Популярні товари",
  announcement: "Оголошення магазину",
};

export const defaultHomeAppearance: HomeAppearance = {
  eyebrow: "DreamShop · Одеса",
  title: "Фруктові чипси та прикраси для коктейлів",
  description: "Натуральні продукти для перекусів, напоїв і гарної подачі.",
  announcement: "",
  announcementLink: "",
  order: [...homeSections],
  hidden: [],
};

const cleaned = (value: unknown, limit: number) => typeof value === "string"
  ? value.replace(/\s+/g, " ").trim().slice(0, limit) : "";
const isSection = (key: unknown): key is HomeSection => homeSections.some((section) => section === key);

export function normalizeHomeAppearance(value: unknown): HomeAppearance {
  const fields = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const order = Array.isArray(fields.order) ? fields.order.filter(isSection) : [];
  const hidden = Array.isArray(fields.hidden)
    ? fields.hidden.filter((key): key is ShowableHomeSection => isSection(key) && key !== "announcement") : [];
  return {
    eyebrow: cleaned(fields.eyebrow, 55) || defaultHomeAppearance.eyebrow,
    title: cleaned(fields.title, 100) || defaultHomeAppearance.title,
    description: cleaned(fields.description, 175) || defaultHomeAppearance.description,
    announcement: cleaned(fields.announcement, 220),
    announcementLink: fields.announcementLink === "/catalog" || fields.announcementLink === "/delivery" ? fields.announcementLink : "",
    order: [...new Set([...order, ...homeSections])],
    hidden: [...new Set(hidden)],
  };
}
