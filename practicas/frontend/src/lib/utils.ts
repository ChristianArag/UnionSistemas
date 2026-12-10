import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Convert Excel column letters to 1-based index (A=1, Z=26, AA=27). */
export function colLettersToIndex(col: string): number {
  let result = 0;
  for (const ch of col.toUpperCase()) {
    result = result * 26 + (ch.charCodeAt(0) - 64);
  }
  return result;
}

/** Convert 1-based index to Excel column letters. */
export function indexToColLetters(index: number): string {
  let n = index;
  let letters = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function parseCellAddress(addr: string): { col: string; row: number } {
  const match = /^([A-Za-z]+)(\d+)$/.exec(addr.trim());
  if (!match) {
    throw new Error(`Dirección de celda inválida: ${addr}`);
  }
  return { col: match[1].toUpperCase(), row: Number(match[2]) };
}

export function parseMergeRange(range: string): {
  startCol: number;
  startRow: number;
  endCol: number;
  endRow: number;
} {
  const [start, end] = range.split(":");
  const a = parseCellAddress(start);
  const b = parseCellAddress(end ?? start);
  return {
    startCol: colLettersToIndex(a.col),
    startRow: a.row,
    endCol: colLettersToIndex(b.col),
    endRow: b.row,
  };
}

/** Resolve dotted path against nested objects/arrays (supports numeric indices). */
export function getByPath(data: unknown, path: string): unknown {
  const parts = path.split(".");
  let current: unknown = data;
  for (const key of parts) {
    if (current === null || current === undefined) return undefined;
    if (/^\d+$/.test(key)) {
      if (!Array.isArray(current)) return undefined;
      current = current[Number(key)];
      continue;
    }
    if (typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

/** Immutable set at dotted path (creates objects/arrays as needed). */
export function setByPath<T extends Record<string, unknown>>(
  data: T,
  path: string,
  value: unknown,
): T {
  const keys = path.split(".");
  const root = structuredClone(data) as Record<string, unknown>;
  let cursor: unknown = root;

  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    const next = keys[i + 1];
    const wantsList = /^\d+$/.test(next);

    if (/^\d+$/.test(key)) {
      const idx = Number(key);
      if (!Array.isArray(cursor)) return root as T;
      while (cursor.length <= idx) cursor.push(wantsList ? [] : {});
      if (wantsList && !Array.isArray(cursor[idx])) cursor[idx] = [];
      if (!wantsList && (cursor[idx] === null || typeof cursor[idx] !== "object" || Array.isArray(cursor[idx]))) {
        cursor[idx] = {};
      }
      cursor = cursor[idx];
      continue;
    }

    const obj = cursor as Record<string, unknown>;
    const existing = obj[key];
    if (wantsList) {
      if (!Array.isArray(existing)) obj[key] = [];
    } else if (
      existing === null ||
      typeof existing !== "object" ||
      Array.isArray(existing)
    ) {
      obj[key] = {};
    }
    cursor = obj[key];
  }

  const last = keys[keys.length - 1];
  if (/^\d+$/.test(last)) {
    const idx = Number(last);
    if (!Array.isArray(cursor)) return root as T;
    while (cursor.length <= idx) cursor.push(null);
    cursor[idx] = value;
  } else {
    (cursor as Record<string, unknown>)[last] = value;
  }
  return root as T;
}
