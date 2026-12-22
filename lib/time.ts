/** Server times are UTC. A time without a zone mark is read as UTC, so it shows right in the person's own time (Lagos is 1 hour ahead). */
export function utc(s: string | number | Date): Date {
  if (typeof s !== "string") return new Date(s);
  return new Date(/(Z|[+-]\d\d:?\d\d)$/.test(s) ? s : s + "Z");
}
export const clock = (s: string) => utc(s).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
