"use client";

import { useState } from "react";
import { toast } from "sonner";
import { SaveBar } from "@/components/admin/form";
import { useHotel } from "@/components/shell/hotel-context";
import { canManage, PageBody, PageHeader, Panel } from "@/components/shell/page";
import { Skeleton } from "@/components/ui/skeleton";
import { fullTypeName, useProductActions, useProductSetup, type ProductType, type SizeChartRow } from "@/lib/products";
import { chartOf, fromDraft, SizeChartEditor, toDraft } from "./size-chart-editor";

export function SizeCharts() {
  const { hotel: shop } = useHotel();
  const { data: setup, error } = useProductSetup(shop.slug);

  return (
    <PageBody>
      <PageHeader
        title="Size charts"
        description="When a customer sends a measurement, like “bust 40”, the assistant suggests a size from these charts. Use body measurements in inches. Without a chart it says it will check with you."
      />
      {setup ? (
        setup.types.map((type) => {
          const rows = setup.sizeCharts.find((chart) => chart.type === type.id)?.rows ?? [];
          // Sarees and bags have nothing to measure.
          if (!type.chart || !(type.enabled || type.products || rows.length)) return null;
          return (
            <ChartPanel
              // A fresh form once the saved chart changes.
              key={`${shop.slug}:${type.id}:${JSON.stringify(rows)}`}
              slug={shop.slug}
              type={type}
              rows={rows}
              maxRows={setup.limits.sizeRows}
              editable={canManage(shop.role)}
            />
          );
        })
      ) : error ? (
        <p className="text-sm text-destructive">{error.message}</p>
      ) : (
        <Skeleton className="h-72 rounded-2xl" />
      )}
    </PageBody>
  );
}

function ChartPanel({
  slug,
  type,
  rows,
  maxRows,
  editable,
}: {
  slug: string;
  type: ProductType;
  rows: SizeChartRow[];
  maxRows: number;
  editable: boolean;
}) {
  const { setSizeChart } = useProductActions(slug);
  // Sizes without measurements stay on screen, so a chart can be filled in bit by bit.
  const blank = type.sizes.filter((size) => size !== "Free size" && !rows.some((row) => row.size === size));
  const order = (size: string) => (type.sizes.includes(size) ? type.sizes.indexOf(size) : type.sizes.length);
  const saved = [...toDraft(rows), ...(editable ? chartOf(blank) : [])].sort((a, b) => order(a.size) - order(b.size));
  const [draft, setDraft] = useState(saved);
  const dirty = JSON.stringify(fromDraft(draft)) !== JSON.stringify(fromDraft(saved));

  return (
    <Panel title={fullTypeName(type)}>
      <div className="p-5">
        {draft.length || editable ? (
          <SizeChartEditor value={draft} chest={type.group === "Men"} maxRows={maxRows} disabled={!editable} onChange={setDraft} />
        ) : (
          <p className="text-sm text-slate-500">No chart yet.</p>
        )}
      </div>
      {editable ? (
        <SaveBar
          dirty={dirty}
          saving={setSizeChart.isPending}
          onReset={() => setDraft(saved)}
          onSave={() =>
            setSizeChart.mutate(
              { type: type.id, rows: fromDraft(draft) },
              {
                onSuccess: () => toast.success(`${fullTypeName(type)} chart saved`),
                onError: (error) => toast.error(error.message),
              },
            )
          }
        />
      ) : null}
    </Panel>
  );
}
