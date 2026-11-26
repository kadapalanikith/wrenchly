// Early-access form validation, shared by the client form and the API route.
// Pure TypeScript with no imports, so it's unit-tested directly with node:test.

export type EarlyAccessInput = {
  name: string;
  garage: string;
  phone: string;
  city: string;
  bays?: string;
  website?: string; // honeypot: real people leave this empty
};

export type EarlyAccessLead = {
  name: string;
  garage: string;
  phone: string; // E.164, +91XXXXXXXXXX
  city: string;
  bays: number | null;
};

export type FieldErrors = Partial<Record<"name" | "garage" | "phone" | "city" | "bays", string>>;

export function normalizeIndianMobile(raw: string): string | null {
  let digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
}

const clean = (s: unknown) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim() : "");

export function validateEarlyAccess(input: Partial<EarlyAccessInput>):
  | { ok: true; lead: EarlyAccessLead; spam: boolean }
  | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const name = clean(input.name);
  const garage = clean(input.garage);
  const city = clean(input.city);
  const bays = clean(input.bays);

  if (name.length < 2) errors.name = "Enter your name.";
  else if (name.length > 80) errors.name = "Name is too long (80 characters max).";

  if (garage.length < 2) errors.garage = "Enter your garage's name.";
  else if (garage.length > 100) errors.garage = "Garage name is too long (100 characters max).";

  const phone = normalizeIndianMobile(clean(input.phone));
  if (!phone) errors.phone = "Enter a 10-digit Indian mobile number, e.g. 98765 43210.";

  if (city.length < 2) errors.city = "Enter your town or city.";
  else if (city.length > 80) errors.city = "City name is too long.";

  let bayCount: number | null = null;
  if (bays) {
    const n = Number(bays);
    if (!Number.isInteger(n) || n < 1 || n > 100) errors.bays = "Enter a number from 1 to 100, or leave it empty.";
    else bayCount = n;
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, lead: { name, garage, phone: phone!, city, bays: bayCount }, spam: clean(input.website).length > 0 };
}
