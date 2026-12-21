"use client";

import { useActionState } from "react";
import { moderateReview } from "./actions";
import type { ReviewStatus } from "../../../lib/community/data";

export function ModerationForm({ id, previous, hasPhoto }: { id: string; previous: ReviewStatus; hasPhoto: boolean }) {
  const [state, action, pending] = useActionState(moderateReview, { status: "idle", message: "" } as const);
  return <form action={action}>
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="previous" value={previous} />
    {hasPhoto && previous !== "published" ? <label>
      <input type="checkbox" name="photoChecked" /> Фото перевірено: товар видно, людей та приватних даних немає.
    </label> : null}
    {previous !== "published" ? <button type="submit" name="decision" value="published" disabled={pending}>Опублікувати</button> : null}
    {previous !== "rejected" ? <button type="submit" name="decision" value="rejected" disabled={pending}>Приховати</button> : null}
    {state.message ? <p role={state.status === "error" ? "alert" : "status"}>{state.message}</p> : null}
  </form>;
}
