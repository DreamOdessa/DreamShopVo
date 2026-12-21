"use client";

import { useActionState } from "react";
import { homeSectionNames, homeSections, type HomeAppearance } from "../../../lib/home-appearance-model";
import { saveHomeAppearance, type AppearanceState } from "./actions";
import styles from "./appearance.module.css";

const initial: AppearanceState = { status: "idle", message: "" };

export function HomeAppearanceForm({ settings }: { settings: HomeAppearance }) {
  const [state, action, pending] = useActionState(saveHomeAppearance, initial);
  return (
    <form action={action} className={styles.homeForm}>
      <p>Тексти й оголошення видно покупцям. Великий логотип залишається на першому екрані.</p>
      <label>Короткий підпис<input defaultValue={settings.eyebrow} name="eyebrow" maxLength={55} /></label>
      <label>Заголовок першого екрана<input defaultValue={settings.title} name="title" maxLength={100} required /></label>
      <label>Опис<textarea defaultValue={settings.description} name="description" maxLength={175} rows={2} /></label>
      <label>Оголошення<textarea defaultValue={settings.announcement} name="announcement" maxLength={220} rows={2} /></label>
      <label>Посилання в оголошенні<select defaultValue={settings.announcementLink} name="announcementLink">
        <option value="">Без посилання</option><option value="/catalog">Каталог</option><option value="/delivery">Доставка та оплата</option>
      </select></label>
      <fieldset>
        <legend>Порядок і видимість секцій</legend>
        <p>Оберіть різні позиції після анімованої вітрини від 2 до {homeSections.length}. Порожнє оголошення не показується.</p>
        <input type="hidden" name="order.showcase" value="1" />
        {homeSections.filter(key => key !== "showcase").map((key) => <div key={key} className={styles.sectionSetting}>
          <label>{homeSectionNames[key]}
            <input type="number" min={2} max={homeSections.length} step={1} name={`order.${key}`} defaultValue={settings.order.filter(item => item !== "showcase").indexOf(key) + 2} required />
          </label>
          {key !== "announcement" ? <label>
            <input type="checkbox" name={`show.${key}`} defaultChecked={!settings.hidden.includes(key)} /> Показувати
          </label> : null}
        </div>)}
      </fieldset>
      <button className="store-primary-action" type="submit" disabled={pending}>{pending ? "Зберігаємо…" : "Зберегти оформлення"}</button>
      {state.message ? <p role={state.status === "error" ? "alert" : "status"}>{state.message}</p> : null}
    </form>
  );
}
