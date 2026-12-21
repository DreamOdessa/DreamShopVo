"use client";

import { useActionState } from "react";
import {
  businessApplicationFields,
  initialBusinessFormState,
} from "../../../lib/business/application";
import styles from "../../../lib/business/business.module.css";
import { submitBusinessApplication } from "./actions";

export function BusinessApplicationForm() {
  const [state, action, pending] = useActionState(submitBusinessApplication, initialBusinessFormState);

  return (
    <form action={action} className={styles.form}>
      <fieldset disabled={pending} className={styles.fields}>
        <legend>Інформація про заклад</legend>
        {businessApplicationFields.map(({ key, label, min, max, type, autoComplete, placeholder, multiline }) => {
          const props = {
            name: key,
            defaultValue: state.values?.[key] ?? "",
            required: min > 0,
            minLength: min || undefined,
            maxLength: max,
            autoComplete,
            placeholder,
          };
          return <label key={key} className={multiline ? styles.full : undefined}>
            {label}{!min ? " (необов’язково)" : null}
            {multiline ? <textarea {...props} rows={3} /> : <input {...props} type={type ?? "text"} />}
          </label>;
        })}
        <label className={styles.consent}>
          <input name="consent" type="checkbox" required defaultChecked={state.values?.consent === "on"} />
          <span>Погоджуюся, що команда DreamShop використає ці дані для розгляду заявки та зв’язку зі мною.</span>
        </label>
        <button className={styles.primary} disabled={pending} type="submit">
          {pending ? "Надсилаємо…" : "Надіслати заявку"}
        </button>
      </fieldset>
      {state.message ? <p role={state.status === "error" ? "alert" : "status"}>{state.message}</p> : null}
    </form>
  );
}
