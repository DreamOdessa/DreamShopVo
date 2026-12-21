"use client";

import { useActionState, useState } from "react";
import type { EditorialEntry } from "../../../lib/store-editorial";
import { removeEditorial, saveEditorial } from "./actions";
import { initialRecipeState } from "./recipe-state";

type Category = { id: string; name: string };

export function EditorialForm({ entry, created, categories }: { entry?: EditorialEntry; created: boolean; categories: Category[] }) {
  const [state, action, pending] = useActionState(saveEditorial, created ? {
    status: "success" as const,
    message: entry?.published ? "Матеріал опубліковано." : "Чернетку збережено.",
  } : initialRecipeState);
  const [deletion, deleteAction, deleting] = useActionState(removeEditorial, initialRecipeState);
  const [confirmed, setConfirmed] = useState(false);
  const [fields, setFields] = useState({
    kind: entry?.kind ?? "recipe",
    title: entry?.title ?? "",
    description: entry?.description ?? "",
    ingredients: entry?.ingredients.join("\n") ?? "",
    steps: entry?.steps.join("\n") ?? "",
    servingTip: entry?.serving_tip ?? "",
    categoryId: entry?.category_id ?? "",
    published: entry?.published ? "yes" : "no",
  });
  const change = <Key extends keyof typeof fields,>(key: Key, value: typeof fields[Key]) =>
    setFields((current) => ({ ...current, [key]: value }));
  const updatedAt = state.updatedAt ?? entry?.updated_at ?? "";

  return <>
    <form action={action} className="admin-form">
      {entry ? <>
        <input type="hidden" name="id" value={entry.id} />
        <input type="hidden" name="updatedAt" value={updatedAt} />
      </> : null}
      <label>Тип матеріалу
        <select name="kind" value={fields.kind} onChange={(event) => change("kind", event.target.value === "serving" ? "serving" : "recipe")}>
          <option value="recipe">Рецепт</option>
          <option value="serving">Ідея подачі</option>
        </select>
      </label>
      <label>Назва<input name="title" minLength={3} maxLength={100} required value={fields.title} onChange={(event) => change("title", event.target.value)} /></label>
      <label>Короткий опис<textarea name="description" minLength={3} maxLength={400} rows={3} required value={fields.description} onChange={(event) => change("description", event.target.value)} /></label>
      <label>Інгредієнти (по одному на рядок)<textarea name="ingredients" maxLength={3000} rows={5} required={fields.kind === "recipe"} value={fields.ingredients} onChange={(event) => change("ingredients", event.target.value)} /></label>
      <label>Кроки приготування (по одному на рядок)<textarea name="steps" maxLength={5000} rows={5} required={fields.kind === "recipe"} value={fields.steps} onChange={(event) => change("steps", event.target.value)} /></label>
      <label>Ідея подачі<textarea name="servingTip" maxLength={650} rows={4} required={fields.kind === "serving"} value={fields.servingTip} onChange={(event) => change("servingTip", event.target.value)} /></label>
      <label>Категорія товарів (необов’язково)
        <select name="categoryId" value={fields.categoryId} onChange={(event) => change("categoryId", event.target.value)}>
          <option value="">Посилання на весь каталог</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
      </label>
      <label>Видимість
        <select name="published" value={fields.published} onChange={(event) => change("published", event.target.value)}>
          <option value="no">Чернетка (видно лише в адмінці)</option>
          <option value="yes">Опубліковано (видно покупцям)</option>
        </select>
      </label>
      <button type="submit" className="admin-submit-button" disabled={pending || deleting}>
        {pending ? "Збереження…" : fields.published === "yes" ? "Зберегти й опублікувати" : "Зберегти чернетку"}
      </button>
      <p role={state.status === "error" ? "alert" : "status"}>{state.message}</p>
    </form>
    {entry ? <details>
      <summary>Видалити матеріал</summary>
      <form action={deleteAction} className="admin-form">
        <input type="hidden" name="id" value={entry.id} />
        <input type="hidden" name="updatedAt" value={updatedAt} />
        <label><input type="checkbox" name="confirmed" value="yes" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /> Підтверджую остаточне видалення</label>
        <button type="submit" className="admin-submit-button" disabled={!confirmed || deleting || pending}>Видалити остаточно</button>
        <p role={deletion.status === "error" ? "alert" : "status"}>{deletion.message}</p>
      </form>
    </details> : null}
  </>;
}
