import { fullTypeName, type ImportRow, type ProductType } from "./products";

/**
 * A shop's own Excel or CSV list, read in the browser: only the text of its
 * cells is sent to the API. The readers load when a file is opened.
 */

export interface Sheet {
  name: string;
  rows: string[][];
}

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_ROWS = 5_000;

/** Must match DATE_CELL in mehmaan-api `src/retail/products/import.ts`. */
export const DATE_CELL = "#DATE";

export async function readSpreadsheet(file: File): Promise<Sheet[]> {
  if (file.size > MAX_FILE_BYTES) throw new Error("The file can be at most 5 MB.");
  if (/\.xls$/i.test(file.name)) {
    throw new Error("This is an old Excel file. Open it in Excel and save it as .xlsx first.");
  }
  const sheets = /\.xlsx$/i.test(file.name)
    ? await readExcel(file)
    : /\.(csv|txt)$/i.test(file.name)
      ? [{ name: file.name, rows: await readCsv(file) }]
      : null;
  if (!sheets) throw new Error("Choose an Excel (.xlsx) or CSV file.");
  const filled = sheets.filter((sheet) => sheet.rows.some((row) => row.some(Boolean)));
  if (!filled.length) throw new Error("This file is empty.");
  return filled;
}

async function readExcel(file: File): Promise<Sheet[]> {
  const { default: readExcelFile } = await import("read-excel-file/browser");
  try {
    const sheets = await readExcelFile(file);
    return sheets.map(({ sheet, data }) => ({ name: sheet, rows: data.map((row) => row.map(cellText)) }));
  } catch {
    throw new Error("This Excel file can't be opened. Save it again as .xlsx, without a password.");
  }
}

function cellText(cell: unknown): string {
  if (cell === null || cell === undefined) return "";
  if (cell instanceof Date) return DATE_CELL;
  // 1299.9999999999998 is how a file may store 1300.
  if (typeof cell === "number") return String(Math.round(cell * 10_000) / 10_000);
  if (typeof cell === "boolean") return cell ? "yes" : "no";
  return String(cell).trim();
}

async function readCsv(file: File): Promise<string[][]> {
  const { default: Papa } = await import("papaparse");
  const bytes = await file.arrayBuffer();
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // Excel on Windows saves plain CSV in the old Western encoding.
    text = new TextDecoder("windows-1252").decode(bytes);
  }
  const { data } = Papa.parse<string[]>(text, { skipEmptyLines: false });
  // The quote is ours: see `safeCell`.
  return data.map((row) => row.map((cell) => cell.trim().replace(/^'(?=[=+\-@])/, "")));
}

// ── Columns ─────────────────────────────────────────────────────────────

export interface Target {
  id: string;
  label: string;
  required?: boolean;
}

/** What a column can be: the product's own fields, then details of its type. */
export function targetsFor(types: ProductType[]): Target[] {
  const details = new Map<string, string>();
  for (const type of types.filter((item) => item.enabled)) {
    for (const field of type.fields) if (!details.has(field.key)) details.set(field.key, field.label);
  }
  return [
    { id: "name", label: "Name", required: true },
    { id: "price", label: "Price", required: true },
    { id: "offerPrice", label: "Offer price" },
    { id: "code", label: "Product code" },
    { id: "type", label: "Product type" },
    { id: "size", label: "Sizes" },
    { id: "colour", label: "Colour" },
    { id: "stock", label: "Stock" },
    { id: "description", label: "Description" },
    ...[...details].map(([key, label]) => ({ id: `detail:${key}`, label })),
  ];
}

const HEADINGS: Array<[string, RegExp]> = [
  ["code", /^(product |item |design |style |article |model )?(code|sku|no|number|id)$|^sku( code)?$|^(design|article)$/],
  ["offerPrice", /^(offer|sale|selling|special|discount|discounted|our|net|final)( price| rate)?$/],
  ["price", /^(mrp|price|rate|amount|retail price|unit price|regular price|price (inr|rs)|mrp (inr|rs))$/],
  ["name", /^(name|title|product|item|particulars|(product|item) (name|title))$/],
  ["type", /^(type|category|(product|item) (type|category)|sub ?category|department)$/],
  ["size", /^(available )?sizes?( available)?$/],
  ["colour", /^(available )?(colou?rs?|shades?)( available)?$/],
  ["stock", /^(stock|qty|quantity|pieces|pcs|count|available|in stock|(closing|current|available) (stock|qty)|stock (qty|quantity|count))$/],
  ["description", /^(product )?(description|details|about|remarks)$/],
  ["detail:fabric", /^(fabric|material|cloth)( type)?$/],
  ["detail:pattern", /^(pattern|work|print|design type)$/],
  ["detail:neck", /^(neck|neckline|neck type)$/],
  ["detail:sleeve", /^(sleeve|sleeves|sleeve (type|length))$/],
];

const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function guess(heading: string, targets: Target[]): string {
  const text = plain(heading);
  if (!text) return "";
  const id =
    HEADINGS.find(([, pattern]) => pattern.test(text))?.[0] ??
    targets.find((target) => plain(target.label) === text)?.id ??
    "";
  return targets.some((target) => target.id === id) ? id : "";
}

/** Shops put their name and address above the list: the headings come later. */
export function findHeading(rows: string[][], targets: Target[]): number {
  const score = (row: string[]) => new Set(row.map((cell) => guess(cell, targets)).filter(Boolean)).size;
  const top = rows.slice(0, 15).map(score);
  const best = Math.max(...top);
  return best >= 2 ? top.indexOf(best) : rows.findIndex((row) => row.some(Boolean));
}

/** The target of each column, "" for none. Each target is used once. */
export function guessColumns(headings: string[], targets: Target[]): string[] {
  const used = new Set<string>();
  const columns = headings.map((heading) => {
    const id = guess(heading, targets);
    if (!id || used.has(id)) return "";
    used.add(id);
    return id;
  });
  // "Selling price" without an MRP is simply the price.
  if (!used.has("price")) return columns.map((id) => (id === "offerPrice" ? "price" : id));
  return columns;
}

export function toImportRows(rows: string[][], heading: number, columns: string[]): ImportRow[] {
  return rows.slice(heading + 1).flatMap((row, index) => {
    const cells: Record<string, string> = {};
    const details: Record<string, string> = {};
    columns.forEach((target, column) => {
      const text = (row[column] ?? "").slice(0, 2_000);
      if (!target || !text) return;
      if (target.startsWith("detail:")) details[target.slice(7)] = text;
      else cells[target] = text;
    });
    const empty = !Object.keys(cells).length && !Object.keys(details).length;
    // Counted as Excel does, from 1.
    return empty ? [] : [{ row: heading + index + 2, cells, details }];
  });
}

// ── Files to download ───────────────────────────────────────────────────

/** A cell starting with these is a formula to Excel. */
const safeCell = (cell: string) => (/^[=+\-@\t\r]/.test(cell) ? `'${cell}` : cell);

export async function downloadCsv(name: string, rows: string[][]): Promise<void> {
  const { default: Papa } = await import("papaparse");
  // Without the mark, Excel shows "₹" and Indian languages as symbols.
  const blob = new Blob(["﻿", Papa.unparse(rows.map((row) => row.map(safeCell)))], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Both ways to write sizes, with types this shop sells. */
export function sampleRows(types: ProductType[]): string[][] {
  const offered = types.filter((type) => type.enabled);
  const sized = offered.find((type) => type.sizes.length > 2) ?? offered[0];
  const other = offered.find((type) => type !== sized) ?? sized;
  const [first, second, third] = sized.sizes;
  const code = (type: ProductType, number: number) => `${type.prefix}-${number}`;
  return [
    ["Code", "Name", "Type", "Price", "Offer price", "Colour", "Size", "Stock", "Fabric", "Description"],
    [code(sized, 501), "Example one", fullTypeName(sized), "1450", "1299", "Blue, Red", [first, second, third].filter(Boolean).join(", "), "yes", "Cotton", "All sizes in one row"],
    [code(sized, 502), "Example two", fullTypeName(sized), "999", "", "Green", first, "4", "Rayon", "One row for each size, with pieces"],
    [code(sized, 502), "Example two", fullTypeName(sized), "999", "", "Green", second ?? first, "0", "Rayon", ""],
    [code(other, 503), "Example three", fullTypeName(other), "2500", "", "Maroon", other.sizes[0], "yes", "", ""],
  ].filter((row, index, all) => index < 3 || row[6] !== all[index - 1][6] || row[0] !== all[index - 1][0]);
}
