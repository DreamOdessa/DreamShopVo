"use client";
import { useEffect, useState } from "react";

import { findRecipeProducts } from "./actions";
import type { IngredientLink, RecipeProductOption } from "./recipe-input";
import styles from "./recipe-editor.module.css";

export function RecipeProductPicker({ links, onChange, initialOptions, disabled }: {
  links: IngredientLink[];
  onChange: (links: IngredientLink[]) => void;
  initialOptions: RecipeProductOption[];
  disabled: boolean;
}) {
  const [options, setOptions] = useState(() => Object.fromEntries(initialOptions.map((item) => [item.id, item])));
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<RecipeProductOption[]>([]);
  const [state, setState] = useState<"idle" | "searching" | "ready" | "error">("idle");
  const [open, setOpen] = useState(false);
  const trimmed = query.trim();

  useEffect(() => {
    if (!open || trimmed.length < 2) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void findRecipeProducts(trimmed).then((items) => {
        if (active) { setResults(items); setState("ready"); }
      }).catch(() => { if (active) setState("error"); });
    }, 200);
    return () => { active = false; window.clearTimeout(timer); };
  }, [trimmed, open]);

  function update(id: string, change: Partial<IngredientLink>) {
    onChange(links.map((link) => link.product_id === id ? { ...link, ...change } : link));
  }

  return <fieldset className={styles.panel} disabled={disabled}>
    <legend>Товари з каталогу</legend>
    <input type="hidden" name="linkedProducts" value={JSON.stringify(links)} />
    <p>Прив’язані товари отримають посилання у рецепті. Кількість означає упаковки для кошика, а не грами чи мілілітри.</p>
    <details open={open} onToggle={(event) => {
      setOpen(event.currentTarget.open);
      if (event.currentTarget.open && trimmed.length >= 2) setState("searching");
    }}>
      <summary>Знайти й додати товар</summary>
      <label>Пошук товару
        <input type="search" value={query} maxLength={80} placeholder="Введіть назву товару" onChange={(event) => {
          const value = event.currentTarget.value;
          if (value.trim() !== trimmed) {
            setResults([]);
            setState(value.trim().length >= 2 ? "searching" : "idle");
          }
          setQuery(value);
        }} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
      </label>
      <p role="status">{state === "error" ? "Не вдалося знайти товари. Спробуйте ще раз." : state === "searching" ? "Шукаємо…" :
        state === "ready" ? (results.length ? `Знайдено товарів: ${results.length}` : "Товарів не знайдено.") : "Введіть щонайменше 2 символи."}</p>
      {state === "ready" && results.length ? <ul className={styles.results} aria-label="Результати пошуку">
        {results.map((result) => {
          const added = links.some((link) => link.product_id === result.id);
          return <li key={result.id}>
            <button type="button" aria-label={`${added ? "Уже додано" : "Додати"}: ${result.name}`} disabled={added || links.length >= 25}
              onClick={() => {
                setOptions((current) => ({ ...current, [result.id]: result }));
                onChange([...links, { product_id: result.id, quantity: 1 }]);
              }}>{result.name}{added ? " · додано" : ""}</button>
          </li>;
        })}
      </ul> : null}
    </details>
    {links.length ? <ul className={styles.chosen}>
      {links.map((link) => {
        const name = options[link.product_id]?.name ?? link.label ?? "Товар недоступний";
        return <li key={link.product_id}>
          <strong>{name}</strong>
          <label>Кількість упаковок ({name})
            <input type="number" required min={1} max={99} value={link.quantity || ""} onChange={(event) => {
              const value = event.currentTarget.value;
              update(link.product_id, { quantity: value ? Number(value) : 0 });
            }} />
          </label>
          <label>Як назвати в рецепті ({name}, за бажанням)
            <input type="text" maxLength={160} value={link.label ?? ""} placeholder="Наприклад, 20 мл сиропу" onChange={(event) => update(link.product_id, { label: event.currentTarget.value })} />
          </label>
          <button type="button" aria-label={`Прибрати: ${name}`} onClick={() => onChange(links.filter((item) => item.product_id !== link.product_id))}>Прибрати</button>
        </li>;
      })}
    </ul> : <p>Ще не додано жодного товару.</p>}
    {links.length >= 25 ? <p>Досягнуто ліміту: 25 товарів.</p> : null}
  </fieldset>;
}
