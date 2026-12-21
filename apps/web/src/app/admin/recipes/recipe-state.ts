export type RecipeState = { status: "idle" | "error" | "success"; message: string; updatedAt?: string };

export const initialRecipeState: RecipeState = { status: "idle", message: "" };
