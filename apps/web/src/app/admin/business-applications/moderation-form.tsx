"use client";

import { useActionState } from "react";
import { initialBusinessFormState } from "../../../lib/business/application";
import styles from "../../../lib/business/business.module.css";
import { moderateBusinessApplication } from "./actions";

export function BusinessModerationForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(moderateBusinessApplication, initialBusinessFormState);

  return <form action={action} className={styles.decisions}>
    <input type="hidden" name="id" value={id} />
    <label>Постійна знижка, %
      <input name="percent" type="number" min={1} max={100} step={1} inputMode="numeric" required />
    </label>
    <p>Якщо в акаунті вже є більша персональна знижка, вона збережеться. Знижки не додаються.</p>
    <label>Коментар для закладу (необов’язково)
      <textarea name="note" maxLength={1000} rows={2} />
    </label>
    <div>
      <button className={styles.primary} name="decision" value="approved" type="submit" disabled={pending}>Схвалити і встановити знижку</button>
      <button className={styles.secondary} name="decision" value="rejected" type="submit" disabled={pending} formNoValidate>Відхилити заявку</button>
    </div>
    {state.message ? <p role={state.status === "error" ? "alert" : "status"}>{state.message}</p> : null}
  </form>;
}
