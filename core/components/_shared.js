/** Shared prop validation helpers for standard components. */

export function requireString(value, name, { allowEmpty = false } = {}) {
  if (typeof value !== "string") throw new Error(`${name} must be a string`);
  if (!allowEmpty && !value.trim()) throw new Error(`${name} must not be empty`);
  return value;
}

export function optionalString(value, name) {
  if (value === undefined || value === null) return "";
  return requireString(String(value), name, { allowEmpty: true });
}

export function requireColor(value, name, fallback) {
  const color = value === undefined || value === null ? fallback : String(value);
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) {
    throw new Error(`${name} must be a #rrggbb color`);
  }
  return color;
}

export function numberOr(value, fallback, min = -Infinity, max = Infinity) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function oneOf(value, allowed, fallback, name = "value") {
  if (value === undefined || value === null) return fallback;
  if (!allowed.includes(value)) {
    throw new Error(`${name} must be one of: ${allowed.join(", ")}`);
  }
  return value;
}
