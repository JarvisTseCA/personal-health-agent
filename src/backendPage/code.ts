/**
 * The real backend code the backend page shows beside its pseudocode.
 *
 * The code is a copy of the backend's files as they were in one commit (snapshot/, made by
 * `npm run snapshot:backend`). The page never reads the backend itself, so it shows the same
 * lines with or without a backend, and "See on GitHub" opens those same lines in that commit.
 *
 * A step of the pseudocode names its code by what is written in it, never by line numbers:
 * which function (or which stretch between two lines) to show, and which lines of it to light
 * up. The line numbers on the page are worked out here, from the copy.
 */
import manifestText from "./snapshot/manifest.json?raw";

const FILES = import.meta.glob("./snapshot/app/*.py", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

/** Which commit of the backend the copy was taken from. */
export const SNAPSHOT: { repo: string; commit: string; date: string; files: string[] } = JSON.parse(manifestText);

/**
 * A stretch of a file to show: a whole top-level function (with the lines above it that start
 * with "@"), or the lines from the one that starts with `from` to the one that starts with `to`
 * (`from` alone: that one line).
 */
export type Piece = { fn: string } | { from: string; to?: string };

/**
 * A stretch of what is shown to light up: the first line that has `from` in it, up to the
 * first line at or after it that has `to` in it. A string alone: that one line.
 */
export type Lit = string | [from: string, to: string];

/** The code for one step: a file of the backend ("app/main.py"), what to show of it, and what to light up. */
export interface CodeRef {
  file: string;
  show: Piece[];
  lit: Lit[];
}

/** One line as the page shows it, with its real line number in the file. */
export interface CodeRow {
  n: number;
  text: string;
  lit: boolean;
  /** The first line of a stretch that doesn't follow the one above it in the file */
  apart: boolean;
}

export interface ShownCode {
  file: string;
  /** The first and the last line shown, as numbered in the file */
  from: number;
  to: number;
  rows: CodeRow[];
  /** The same lines of the same commit on GitHub */
  url: string;
}

/**
 * Where the page scrolls to when it shows a step's code: the first line of the longest lit
 * stretch (the first of them when two are as long), as a place in `rows`. A step often lights
 * a constant near the top of the file and then the lines that use it; the lines that do the
 * work are the ones to bring into view.
 */
export function mainLit(rows: CodeRow[]): number {
  let best = 0;
  let longest = 0;
  for (let i = 0; i < rows.length; i++) {
    if (!rows[i].lit) continue;
    let end = i;
    while (end + 1 < rows.length && rows[end + 1].lit) end++;
    if (end - i + 1 > longest) [best, longest] = [i, end - i + 1];
    i = end;
  }
  return best;
}

const cache = new Map<string, string[]>();
/** A file of the copy, line by line. */
export function linesOf(file: string): string[] {
  let lines = cache.get(file);
  if (!lines) {
    const text = FILES[`./snapshot/${file}`];
    if (text === undefined) throw new Error(`${file} is not in the copy of the backend (scripts/snapshot-backend-code.mjs lists the files)`);
    lines = text.replace(/\n$/, "").split("\n");
    cache.set(file, lines);
  }
  return lines;
}

const count = (text: string, chars: string) => [...text].filter((c) => chars.includes(c)).length;

/** Where a function's signature ends: the line with the ":" that closes it (it can run over several lines). */
function signatureEnd(lines: string[], def: number): number {
  let depth = 0;
  for (let i = def; i < lines.length; i++) {
    depth += count(lines[i], "([{") - count(lines[i], ")]}");
    if (depth <= 0 && lines[i].trimEnd().endsWith(":")) return i;
  }
  throw new Error(`the signature that starts on line ${def + 1} never ends`);
}

/** The first and the last line of a piece, counted from 0. */
function span(file: string, piece: Piece): [number, number] {
  const lines = linesOf(file);
  if ("fn" in piece) {
    const def = lines.findIndex((l) => l.startsWith(`def ${piece.fn}(`));
    if (def < 0) throw new Error(`${file} has no function ${piece.fn}`);
    let start = def;
    while (start > 0 && lines[start - 1].startsWith("@")) start--;
    // The body: every line up to the next one that starts at the left edge.
    let end = signatureEnd(lines, def);
    for (let i = end + 1; i < lines.length; i++) {
      if (lines[i].trim() === "") continue;
      if (!/^\s/.test(lines[i])) break;
      end = i;
    }
    return [start, end];
  }
  const start = lines.findIndex((l) => l.startsWith(piece.from));
  if (start < 0) throw new Error(`${file} has no line that starts with: ${piece.from}`);
  if (piece.to === undefined) return [start, start];
  const end = lines.findIndex((l, i) => i > start && l.startsWith(piece.to!));
  if (end < 0) throw new Error(`${file} has no line after line ${start + 1} that starts with: ${piece.to}`);
  return [start, end];
}

/**
 * The lines of a function's opening comment, when it runs over several lines: [first, last],
 * counted from 0. The page folds those into one line, `"""…"""`; the lines after keep their numbers.
 */
function longComment(lines: string[], start: number, end: number): [number, number] | null {
  const def = lines.findIndex((l, i) => i >= start && i <= end && l.startsWith("def "));
  if (def < 0) return null;
  const first = signatureEnd(lines, def) + 1;
  const opening = lines[first]?.trim() ?? "";
  if (!opening.startsWith('"""') || opening.indexOf('"""', 3) >= 0) return null;
  const last = lines.findIndex((l, i) => i > first && l.includes('"""'));
  return last < 0 || last > end ? null : [first, last];
}

/** What the page shows for a step: its lines with their real numbers, the ones to light up marked. */
export function codeFor(ref: CodeRef): ShownCode {
  const lines = linesOf(ref.file);
  const rows: CodeRow[] = [];
  for (const piece of ref.show) {
    const [start, end] = span(ref.file, piece);
    const folded = "fn" in piece ? longComment(lines, start, end) : null;
    for (let i = start; i <= end; i++) {
      const apart = i === start && rows.length > 0 && rows[rows.length - 1].n !== i;
      if (folded && i === folded[0]) {
        rows.push({ n: i + 1, text: `${lines[i].match(/^\s*/)![0]}"""…"""`, lit: false, apart });
        i = folded[1];
      } else {
        rows.push({ n: i + 1, text: lines[i], lit: false, apart });
      }
    }
  }
  for (const lit of ref.lit) {
    const [from, to] = typeof lit === "string" ? [lit, lit] : lit;
    const first = rows.findIndex((r) => r.text.includes(from));
    if (first < 0) throw new Error(`${ref.file}: nothing shown has: ${from}`);
    const last = rows.findIndex((r, i) => i >= first && r.text.includes(to));
    if (last < 0) throw new Error(`${ref.file}: nothing shown after line ${rows[first].n} has: ${to}`);
    for (let i = first; i <= last; i++) rows[i].lit = true;
  }
  const from = rows[0].n;
  const to = rows[rows.length - 1].n;
  return {
    file: ref.file, from, to, rows,
    url: `https://github.com/${SNAPSHOT.repo}/blob/${SNAPSHOT.commit}/backend/${ref.file}#L${from}-L${to}`,
  };
}
