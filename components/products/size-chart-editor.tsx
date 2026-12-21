"use client";

import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SizeChartRow } from "@/lib/products";

/** A chart while it is being typed: text, so "36." and "" are possible. */
export type ChartDraft = Array<Record<keyof SizeChartRow, string>>;

const PARTS = [
  { label: "Bust", min: "bustMin", max: "bustMax" },
  { label: "Waist", min: "waistMin", max: "waistMax" },
  { label: "Hip", min: "hipMin", max: "hipMax" },
] as const;

const emptyRow = (size: string): ChartDraft[number] => ({
  size,
  bustMin: "",
  bustMax: "",
  waistMin: "",
  waistMax: "",
  hipMin: "",
  hipMax: "",
});

export const chartOf = (sizes: string[]): ChartDraft => sizes.map(emptyRow);

export function toDraft(rows: SizeChartRow[]): ChartDraft {
  return rows.map(
    (row) =>
      Object.fromEntries(
        Object.entries(row).map(([key, value]) => [key, value === null ? "" : String(value)]),
      ) as ChartDraft[number],
  );
}

/** Rows with a size and at least one measurement; the rest were left blank. */
export function fromDraft(draft: ChartDraft): SizeChartRow[] {
  const inches = (text: string) => (text.trim() && Number.isFinite(Number(text)) ? Number(text) : null);
  return draft.flatMap((row) => {
    const parsed: SizeChartRow = {
      size: row.size.trim(),
      bustMin: inches(row.bustMin),
      bustMax: inches(row.bustMax),
      waistMin: inches(row.waistMin),
      waistMax: inches(row.waistMax),
      hipMin: inches(row.hipMin),
      hipMax: inches(row.hipMax),
    };
    return parsed.size && PARTS.some((part) => parsed[part.min] !== null || parsed[part.max] !== null) ? [parsed] : [];
  });
}

export function SizeChartEditor({
  value,
  chest = false,
  maxRows,
  disabled,
  onChange,
}: {
  value: ChartDraft;
  /** Men's sizes are known by the chest; it is stored as the bust. */
  chest?: boolean;
  maxRows: number;
  disabled?: boolean;
  onChange: (value: ChartDraft) => void;
}) {
  const parts = PARTS.map((part) => (chest && part.label === "Bust" ? { ...part, label: "Chest" } : part));
  const set = (index: number, key: keyof SizeChartRow, text: string) =>
    onChange(value.map((row, at) => (at === index ? { ...row, [key]: text } : row)));

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-500">
              <th className="w-24 pb-2 font-medium">Size</th>
              {parts.map((part) => (
                <th key={part.label} className="pb-2 font-medium">
                  {part.label} (inches)
                </th>
              ))}
              <th className="w-9" />
            </tr>
          </thead>
          <tbody>
            {value.map((row, index) => (
              <tr key={index}>
                <td className="py-1 pr-3">
                  <input
                    className="field"
                    value={row.size}
                    maxLength={20}
                    disabled={disabled}
                    aria-label={`Size in row ${index + 1}`}
                    onChange={(event) => set(index, "size", event.target.value)}
                  />
                </td>
                {parts.map((part) => (
                  <td key={part.label} className="py-1 pr-3">
                    <span className="flex items-center gap-1.5">
                      {([part.min, part.max] as const).map((key, side) => (
                        <input
                          key={key}
                          className="field px-2! text-center"
                          inputMode="decimal"
                          maxLength={5}
                          disabled={disabled}
                          placeholder={side ? "to" : "from"}
                          aria-label={`${row.size || "Size"} ${part.label.toLowerCase()} ${side ? "to" : "from"}`}
                          value={row[key]}
                          onChange={(event) => set(index, key, event.target.value.replace(/[^\d.]/g, ""))}
                        />
                      ))}
                    </span>
                  </td>
                ))}
                <td className="py-1">
                  {disabled ? null : (
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Remove ${row.size || "row"}`}
                      onClick={() => onChange(value.filter((_, at) => at !== index))}
                    >
                      <X />
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {disabled ? null : (
        <Button
          size="sm"
          variant="outline"
          disabled={value.length >= maxRows}
          onClick={() => onChange([...value, emptyRow("")])}
        >
          <Plus className="size-3.5" />
          Add size
        </Button>
      )}
    </div>
  );
}
