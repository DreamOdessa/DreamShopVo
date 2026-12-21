import { describe, expect, it } from "vitest";
import { parseBusinessApplication } from "./application";

function businessForm() {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    venue_name: " Майстерня напоїв ",
    venue_type: "Кав’ярня",
    city: "Одеса",
    address: "вулиця Тестова, 21",
    contact_name: "Тестова контактна особа",
    contact_phone: "+380 (50) 123-45-67",
    audience: "Відвідувачі кав’ярні",
    consent: "on",
  })) form.set(key, value);
  return form;
}

describe("business application form", () => {
  it("trims text, supports optional contacts, and requires affirmative consent", () => {
    const form = businessForm();
    expect(parseBusinessApplication(form).fields).toMatchObject({
      venue_name: "Майстерня напоїв",
      contact_email: "",
      consent: true,
    });
    form.delete("consent");
    expect(parseBusinessApplication(form).error).toContain("згоду");
  });

  it("does not silently accept a malformed phone or oversized address", () => {
    const form = businessForm();
    form.set("contact_phone", "Не телефон");
    expect(parseBusinessApplication(form).error).toContain("Телефон");
    form.set("address", "x".repeat(301));
    expect(parseBusinessApplication(form).error).toContain("Адреса");
  });
});
