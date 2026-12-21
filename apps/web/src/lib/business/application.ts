export const businessApplicationStatuses = [
  { key: "pending", label: "На розгляді" },
  { key: "approved", label: "Схвалено" },
  { key: "rejected", label: "Відхилено" },
] as const;

export const businessApplicationFields = [
  { key: "venue_name", label: "Назва закладу", min: 2, max: 160 },
  { key: "venue_type", label: "Тип закладу", min: 2, max: 100, placeholder: "Опишіть своїми словами" },
  { key: "city", label: "Місто", min: 2, max: 100, autoComplete: "address-level2" },
  { key: "address", label: "Адреса закладу", min: 4, max: 300, autoComplete: "street-address" },
  { key: "contact_name", label: "Контактна особа", min: 2, max: 160, autoComplete: "name" },
  { key: "contact_phone", label: "Телефон", min: 6, max: 40, type: "tel", autoComplete: "tel" },
  { key: "contact_email", label: "Електронна пошта", min: 0, max: 254, type: "email", autoComplete: "email" },
  { key: "website", label: "Сайт або соцмережі", min: 0, max: 500 },
  { key: "audience", label: "Що ви продаєте і хто ваші клієнти", min: 2, max: 1000, multiline: true, placeholder: "Опишіть асортимент, формат роботи й аудиторію закладу" },
  { key: "notes", label: "Потрібні товари, обсяги та інші деталі", min: 0, max: 2000, multiline: true, placeholder: "Що плануєте замовляти і як часто?" },
] satisfies ReadonlyArray<{
  key: string;
  label: string;
  min: number;
  max: number;
  type?: "tel" | "email";
  autoComplete?: string;
  placeholder?: string;
  multiline?: boolean;
}>;

export type BusinessFormState = {
  status: "idle" | "error" | "success";
  message: string;
  values?: Record<string, string>;
};
export const initialBusinessFormState: BusinessFormState = { status: "idle", message: "" };
export const businessApplicationId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseBusinessApplication(form: FormData) {
  const values: Record<string, string> = {};
  for (const field of businessApplicationFields) {
    const value = form.get(field.key);
    values[field.key] = typeof value === "string" ? value.trim().slice(0, field.max + 1) : "";
  }
  const consent = form.get("consent") === "on";
  values.consent = consent ? "on" : "";
  const invalid = businessApplicationFields.find(({ key, min, max }) => {
    const value = values[key] ?? "";
    if (value.length < min || value.length > max) return true;
    if (key === "contact_email" && value) return !emailPattern.test(value);
    if (key === "contact_phone") {
      return !/^[+0-9(). -]+$/.test(value) || !/^\d{6,20}$/.test(value.replace(/\D/g, ""));
    }
    return false;
  });
  if (invalid) return { error: `Перевірте поле «${invalid.label}».`, values };
  if (!consent) return { error: "Підтвердьте згоду на розгляд заявки.", values };
  return { fields: { ...values, consent }, values };
}

export const businessDate = new Intl.DateTimeFormat("uk-UA", {
  dateStyle: "medium",
  timeZone: "Europe/Kyiv",
});
