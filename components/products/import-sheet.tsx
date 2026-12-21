"use client";

import { Download, FileSpreadsheet, Images, Loader2 } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ToggleRow } from "@/components/admin/form";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ApiError } from "@/lib/api";
import { formatPaise } from "@/lib/booking-engine";
import {
  byGroup,
  IMPORT_BATCH,
  useProductActions,
  type ImportPlan,
  type ImportResult,
  type ProductSetup,
} from "@/lib/products";
import {
  DATE_CELL,
  downloadCsv,
  findHeading,
  guessColumns,
  MAX_ROWS,
  readSpreadsheet,
  sampleRows,
  targetsFor,
  toImportRows,
  type Sheet as FileSheet,
} from "@/lib/spreadsheet";

interface OpenFile {
  name: string;
  sheets: FileSheet[];
  sheet: number;
  /** Row of the headings, from 0. */
  heading: number;
  columns: string[];
}

type Step = "file" | "columns" | "check" | "saving" | "done";

const TITLES: Record<Step, string> = {
  file: "Import products",
  columns: "Match the columns",
  check: "Check before importing",
  saving: "Importing…",
  done: "Import finished",
};
const SHOWN = 50;
const TRIES = 3;

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));
const count = (number: number, word: string) => `${number.toLocaleString("en-IN")} ${word}${number === 1 ? "" : "s"}`;
const rowList = (rows: number[]) =>
  `Row${rows.length === 1 ? "" : "s"} ${rows.slice(0, 4).join(", ")}${rows.length > 4 ? "…" : ""}`;

/** A shop's own price list: choose, match columns, check, import. */
export function ImportSheet({
  slug,
  setup,
  onClose,
  onPhotos,
}: {
  slug: string;
  setup: ProductSetup;
  onClose: () => void;
  onPhotos: () => void;
}) {
  const actions = useProductActions(slug);
  const targets = targetsFor(setup.types);
  const picker = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>("file");
  const [reading, setReading] = useState(false);
  const [file, setFile] = useState<OpenFile | null>(null);
  const [defaultType, setDefaultType] = useState("");
  const [typeNames, setTypeNames] = useState<Record<string, string>>({});
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [existing, setExisting] = useState<"skip" | "update">("skip");
  const [active, setActive] = useState(true);
  const [results, setResults] = useState<ImportResult[]>([]);
  const [stopped, setStopped] = useState<string | null>(null);

  const rows = file ? file.sheets[file.sheet].rows : [];
  const importRows = file ? toImportRows(rows, file.heading, file.columns) : [];
  const has = (target: string) => file?.columns.includes(target) ?? false;
  const fresh = plan?.products.filter((product) => product.isNew) ?? [];
  const known = plan?.products.filter((product) => !product.isNew) ?? [];
  const toSave = existing === "update" ? (plan?.products ?? []) : fresh;
  const typeOptions = byGroup(setup.types.filter((type) => type.enabled));

  function openSheet(name: string, sheets: FileSheet[], sheet: number) {
    const heading = findHeading(sheets[sheet].rows, targets);
    setFile({ name, sheets, sheet, heading, columns: guessColumns(sheets[sheet].rows[heading], targets) });
    setPlan(null);
    setTypeNames({});
  }

  async function open(chosen: File) {
    setReading(true);
    try {
      openSheet(chosen.name, await readSpreadsheet(chosen), 0);
      setStep("columns");
    } catch (error) {
      toast.error((error as Error).message);
    }
    setReading(false);
  }

  function setColumn(index: number, target: string) {
    if (!file) return;
    // A field can come from one column only: choosing it here frees the other.
    setFile({
      ...file,
      columns: file.columns.map((now, column) => (column === index ? target : now === target ? "" : now)),
    });
  }

  function check(names = typeNames) {
    actions.checkImport.mutate(
      { rows: importRows, defaultType: defaultType || null, typeNames: names },
      {
        onSuccess: (next) => {
          setPlan(next);
          setResults([]);
          setStopped(null);
          setStep("check");
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  /** Carries on after the batches already saved. */
  async function save() {
    setStep("saving");
    setStopped(null);
    const done = [...results];
    while (done.length < toSave.length) {
      const items = toSave
        .slice(done.length, done.length + IMPORT_BATCH)
        .map(({ isNew, code, type, name, description, price, offerPrice, attributes, variants }) => ({
          isNew,
          code,
          type,
          name,
          description,
          price,
          offerPrice,
          attributes,
          variants,
        }));
      try {
        done.push(...(await send(items)));
        setResults([...done]);
      } catch (error) {
        setStopped((error as Error).message);
        void actions.refresh();
        return;
      }
    }
    void actions.refresh();
    setStep("done");
  }

  /** A batch is safe to send again, so a short break in the connection is no problem. */
  async function send(items: Parameters<typeof actions.importBatch>[0]["items"]) {
    for (let attempt = 1; ; attempt++) {
      try {
        return (await actions.importBatch({ items, existing, active })).results;
      } catch (error) {
        const final = error instanceof ApiError && error.status >= 400 && error.status < 500;
        if (final || attempt === TRIES) throw error;
        await wait(attempt * 1_500);
      }
    }
  }

  const failed = results.flatMap((result, index) =>
    result.status === "failed"
      ? [{ rows: toSave[index].rows, name: result.code, reason: result.reason ?? "Not saved." }]
      : [],
  );
  const problems = [...(plan?.errors ?? []), ...failed];

  function downloadProblems() {
    if (!file) return;
    const reasons = new Map(problems.flatMap(({ rows: lines, reason }) => lines.map((line) => [line, reason] as const)));
    const lines = [...reasons.keys()].sort((a, b) => a - b);
    void downloadCsv("products-to-fix.csv", [
      [...rows[file.heading], "Problem"],
      ...lines.map((line) => {
        const row = rows[line - 1];
        return [...rows[file.heading].map((_, column) => row[column] ?? ""), reasons.get(line) ?? ""];
      }),
    ]);
  }

  const missing = targets.filter((target) => target.required && !has(target.id)).map((target) => target.label);
  const columnsProblem = missing.length
    ? `Choose the column for: ${missing.join(" and ")}.`
    : !has("type") && !defaultType
      ? "Choose the product type below."
      : importRows.length > MAX_ROWS
        ? `A file can have at most ${MAX_ROWS.toLocaleString("en-IN")} rows. Split it into parts.`
        : !importRows.length
          ? "There are no rows below the headings."
          : null;
  const saving = step === "saving" && !stopped;

  return (
    <Sheet open onOpenChange={(next) => (next || saving ? null : onClose())}>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-3xl">
        <SheetHeader className="border-b px-5 py-4 pr-14">
          <SheetTitle className="text-lg">{TITLES[step]}</SheetTitle>
          <SheetDescription>
            {file && step !== "file" ? file.name : "Bring in your price list from Excel, Google Sheets or billing software."}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
          {step === "file" ? (
            <>
              <button
                type="button"
                disabled={reading}
                onClick={() => picker.current?.click()}
                className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-200 px-4 py-12 text-sm font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40"
              >
                {reading ? <Loader2 className="size-7 animate-spin" /> : <FileSpreadsheet className="size-7 text-slate-400" />}
                {reading ? "Reading…" : "Choose an Excel (.xlsx) or CSV file"}
                <span className="text-xs font-normal text-slate-500">
                  Up to {MAX_ROWS.toLocaleString("en-IN")} rows and 5 MB. Nothing is saved until you have checked it.
                </span>
              </button>
              <input
                ref={picker}
                type="file"
                accept=".xlsx,.xls,.csv,.txt"
                hidden
                onChange={(event) => {
                  const chosen = event.target.files?.[0];
                  event.target.value = "";
                  if (chosen) void open(chosen);
                }}
              />
              <div className="space-y-3 text-sm text-slate-600">
                <p>
                  Your own list is fine: you match its columns in the next step. Write sizes as “S, M, L” in one row, or
                  use one row for each size.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void downloadCsv("products-sample.csv", sampleRows(setup.types))}
                >
                  <Download className="size-3.5" />
                  Download a sample
                </Button>
              </div>
            </>
          ) : null}

          {step === "columns" && file ? (
            <>
              <div className="flex flex-wrap gap-4">
                {file.sheets.length > 1 ? (
                  <label className="space-y-1.5 text-sm font-medium text-slate-700">
                    Sheet
                    <select
                      className="field"
                      value={file.sheet}
                      onChange={(event) => openSheet(file.name, file.sheets, Number(event.target.value))}
                    >
                      {file.sheets.map((sheet, index) => (
                        <option key={sheet.name} value={index}>
                          {sheet.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
                <label className="space-y-1.5 text-sm font-medium text-slate-700">
                  Headings are in row
                  <select
                    className="field"
                    value={file.heading}
                    onChange={(event) => {
                      const heading = Number(event.target.value);
                      setFile({ ...file, heading, columns: guessColumns(rows[heading], targets) });
                    }}
                  >
                    {rows.slice(0, 15).map((row, index) => (
                      <option key={index} value={index}>
                        {index + 1}: {row.filter(Boolean).slice(0, 3).join(", ").slice(0, 40) || "empty"}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {rows[file.heading].map((heading, index) => {
                  const examples = rows
                    .slice(file.heading + 1)
                    .map((row) => row[index])
                    .filter(Boolean)
                    .slice(0, 3)
                    .map((cell) => (cell === DATE_CELL ? "a date" : cell));
                  if (!heading && !examples.length) return null;
                  return (
                    <li key={index} className="flex items-center gap-3 px-4 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-800">{heading || `Column ${index + 1}`}</p>
                        <p className="truncate text-xs text-slate-500">{examples.join(" · ") || "empty"}</p>
                      </div>
                      <select
                        className="field w-40! shrink-0"
                        aria-label={`Use ${heading || `column ${index + 1}`} as`}
                        value={file.columns[index] ?? ""}
                        onChange={(event) => setColumn(index, event.target.value)}
                      >
                        <option value="">Don&apos;t import</option>
                        {targets.map((target) => (
                          <option key={target.id} value={target.id}>
                            {target.label}
                          </option>
                        ))}
                      </select>
                    </li>
                  );
                })}
              </ul>

              <label className="block space-y-1.5 text-sm font-medium text-slate-700">
                {has("type") ? "Type for rows without one (optional)" : "What type are these products?"}
                <TypeSelect groups={typeOptions} value={defaultType} onChange={setDefaultType} />
              </label>
            </>
          ) : null}

          {step === "check" && plan ? (
            <>
              <div className="grid grid-cols-3 gap-3 text-center">
                <Total number={fresh.length} label="new" />
                <Total number={known.length} label="already in your shop" />
                <Total number={plan.errors.length} label="with a problem" bad={plan.errors.length > 0} />
              </div>

              {plan.unknownTypes.length || Object.keys(typeNames).length ? (
                <section className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                  <p className="text-sm font-medium text-amber-900">What are these in your product types?</p>
                  {[...new Set([...Object.keys(typeNames), ...plan.unknownTypes])].map((name) => (
                    <div key={name} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
                      <span className="min-w-32 flex-1 font-medium text-slate-800">{name}</span>
                      <div className="w-60 max-w-full">
                        <TypeSelect
                          groups={typeOptions}
                          value={typeNames[name] ?? ""}
                          label={`Type for ${name}`}
                          onChange={(id) => {
                            const names = Object.fromEntries(
                              Object.entries({ ...typeNames, [name]: id }).filter(([, value]) => value),
                            );
                            setTypeNames(names);
                            check(names);
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </section>
              ) : null}

              {known.length ? (
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium text-slate-700">
                    {count(known.length, "product")} already in your shop
                  </legend>
                  <Choice
                    checked={existing === "skip"}
                    title="Skip them"
                    text="Nothing about them changes."
                    onSelect={() => setExisting("skip")}
                  />
                  <Choice
                    checked={existing === "update"}
                    title="Update them from this file"
                    text="Replaces price, stock and details the file has. Empty cells, photos and sizes not in the file stay as they are."
                    onSelect={() => setExisting("update")}
                  />
                </fieldset>
              ) : null}

              {fresh.length ? (
                <div className="rounded-xl border border-slate-200">
                  <ToggleRow
                    title="Show new products to customers now"
                    description="Off: they are added hidden, and you turn each one on after checking it."
                    checked={active}
                    onChange={setActive}
                  />
                </div>
              ) : null}

              {toSave.length ? (
                <section className="space-y-2">
                  <h3 className="text-sm font-medium text-slate-700">Will be imported</h3>
                  <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
                    {toSave.slice(0, SHOWN).map((product) => (
                      <li key={product.code} className="px-4 py-2.5">
                        <p className="text-slate-800">
                          <span className="font-mono text-xs text-slate-500">{product.code}</span>{" "}
                          <span className="font-medium">{product.name ?? ""}</span>
                          {product.price ? ` · ${formatPaise(product.price)}` : ""}
                          {product.offerPrice ? ` (offer ${formatPaise(product.offerPrice)})` : ""}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {[
                            [...new Set(product.variants.map((variant) => variant.colour).filter(Boolean))].join(", "),
                            [...new Set(product.variants.map((variant) => variant.size))].join(", "),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        {product.notes.map((note) => (
                          <p key={note} className="text-xs text-amber-700">
                            {note}
                          </p>
                        ))}
                      </li>
                    ))}
                  </ul>
                  <More total={toSave.length} />
                </section>
              ) : null}

              <Problems problems={problems} onDownload={downloadProblems} />
            </>
          ) : null}

          {step === "saving" ? (
            <div className="space-y-4 py-10 text-center">
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={toSave.length}
                aria-valuenow={results.length}
                className="h-2 overflow-hidden rounded-full bg-slate-100"
              >
                <div
                  className="h-full rounded-full bg-indigo-600 transition-[width]"
                  style={{ width: `${(results.length / toSave.length) * 100}%` }}
                />
              </div>
              <p className="text-sm text-slate-600">
                {results.length} of {count(toSave.length, "product")}
              </p>
              {stopped ? (
                <p className="text-sm text-rose-700">
                  Stopped: {stopped} What is imported so far is saved. Continue to import the rest.
                </p>
              ) : (
                <p className="text-xs text-slate-500">Keep this page open.</p>
              )}
            </div>
          ) : null}

          {step === "done" ? (
            <>
              <div className="grid grid-cols-3 gap-3 text-center">
                <Total number={results.filter((result) => result.status === "created").length} label="added" />
                <Total number={results.filter((result) => result.status === "updated").length} label="updated" />
                <Total number={problems.length} label="not imported" bad={problems.length > 0} />
              </div>
              <Problems problems={problems} onDownload={downloadProblems} />
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 p-4">
                <p className="min-w-48 flex-1 text-sm text-slate-600">
                  Next, add photos. Name them with the product code, like KUR-101.jpg, and add them all at once.
                </p>
                <Button variant="outline" onClick={onPhotos}>
                  <Images className="size-4" />
                  Add photos
                </Button>
              </div>
            </>
          ) : null}
        </div>

        <div className="flex items-center gap-3 border-t bg-slate-50/60 px-5 py-4">
          <p className="min-w-0 flex-1 text-xs text-slate-500" role="status">
            {step === "columns" ? (columnsProblem ?? count(importRows.length, "row")) : null}
          </p>
          {step === "columns" || step === "check" ? (
            <Button
              variant="ghost"
              disabled={actions.checkImport.isPending}
              onClick={() => setStep(step === "check" ? "columns" : "file")}
            >
              Back
            </Button>
          ) : null}
          {step === "file" || step === "done" || stopped ? (
            <Button variant={step === "done" ? "default" : "ghost"} onClick={onClose}>
              {step === "file" ? "Cancel" : step === "done" ? "Done" : "Close"}
            </Button>
          ) : null}
          {step === "columns" ? (
            <Button disabled={columnsProblem !== null || actions.checkImport.isPending} onClick={() => check()}>
              {actions.checkImport.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Check the list
            </Button>
          ) : null}
          {step === "check" ? (
            <Button disabled={!toSave.length || actions.checkImport.isPending} onClick={() => void save()}>
              Import {count(toSave.length, "product")}
            </Button>
          ) : null}
          {step === "saving" && stopped ? <Button onClick={() => void save()}>Continue</Button> : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Total({ number, label, bad = false }: { number: number; label: string; bad?: boolean }) {
  return (
    <div className="rounded-xl border border-slate-200 px-2 py-3">
      <p className={bad ? "text-2xl font-semibold text-rose-700" : "text-2xl font-semibold text-slate-800"}>
        {number.toLocaleString("en-IN")}
      </p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}

function Choice({
  checked,
  title,
  text,
  onSelect,
}: {
  checked: boolean;
  title: string;
  text: string;
  onSelect: () => void;
}) {
  return (
    <label className="flex cursor-pointer gap-3 rounded-xl border border-slate-200 p-3 text-sm has-checked:border-indigo-400 has-checked:bg-indigo-50/40">
      <input type="radio" name="existing" className="mt-1" checked={checked} onChange={onSelect} />
      <span>
        <span className="block font-medium text-slate-800">{title}</span>
        <span className="text-xs text-slate-500">{text}</span>
      </span>
    </label>
  );
}

export function TypeSelect({
  groups,
  value,
  label,
  onChange,
}: {
  groups: ReturnType<typeof byGroup>;
  value: string;
  label?: string;
  onChange: (id: string) => void;
}): ReactNode {
  return (
    <select className="field" aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="">Not chosen</option>
      {groups.map((group) => (
        <optgroup key={group.label} label={group.label}>
          {group.types.map((type) => (
            <option key={type.id} value={type.id}>
              {type.label}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

function Problems({ problems, onDownload }: { problems: ImportPlan["errors"]; onDownload: () => void }) {
  if (!problems.length) return null;
  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-rose-800">Not imported</h3>
        <Button size="sm" variant="outline" onClick={onDownload}>
          <Download className="size-3.5" />
          Download these rows
        </Button>
      </div>
      <ul className="divide-y divide-rose-100 rounded-xl border border-rose-200 bg-rose-50/40 text-sm">
        {problems.slice(0, SHOWN).map((problem) => (
          <li key={problem.rows.join()} className="px-4 py-2.5">
            <p className="font-medium text-slate-800">
              {rowList(problem.rows)}
              {problem.name ? ` · ${problem.name}` : ""}
            </p>
            <p className="text-xs text-rose-800">{problem.reason}</p>
          </li>
        ))}
      </ul>
      <More total={problems.length} />
      <p className="text-xs text-slate-500">Fix them in the downloaded file and import that file.</p>
    </section>
  );
}

function More({ total }: { total: number }) {
  return total > SHOWN ? <p className="text-xs text-slate-500">and {total - SHOWN} more</p> : null;
}
