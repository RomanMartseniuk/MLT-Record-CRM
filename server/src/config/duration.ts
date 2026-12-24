// Milliseconds in one unit.
const UNIT_MS = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 };

// Parses "15m", "8h", "30d" into milliseconds. A unit is mandatory: a bare
// number is ambiguous (jsonwebtoken reads the string "744" as milliseconds).
export function parseDuration(text: string): number {
  const match = /^([1-9]\d*)([smhd])$/.exec(text);
  if (!match) throw new Error(`Invalid duration: "${text}"`);
  return Number(match[1]) * UNIT_MS[match[2] as keyof typeof UNIT_MS];
}
