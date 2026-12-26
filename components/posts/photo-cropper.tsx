"use client";

import { useEffect, useRef } from "react";
import { SHAPES, type CropArea, type Shape } from "@/lib/posts";
import { cn } from "@/lib/utils";

/** Where the crop sits: zoom 1 fills the frame; x and y (0–1) pick the part shown. */
export interface CropView {
  zoom: number;
  x: number;
  y: number;
}

export const START_VIEW: CropView = { zoom: 1, x: 0.5, y: 0.5 };
const FRAME_WIDTH = 320;
const MAX_ZOOM = 4;
/** Instagram's smallest photo width. */
export const MIN_WIDTH = 320;

export const ratioOf = (shape: Shape) => SHAPES.find((item) => item.key === shape)?.ratio ?? 1;

/** The kept part of the photo, in its own pixels. Pure. */
export function cropArea(image: { width: number; height: number }, ratio: number, view: CropView): CropArea {
  // The biggest box of this shape that fits the photo, made smaller by zoom.
  const fitWidth = Math.min(image.width, image.height * ratio);
  const width = fitWidth / view.zoom;
  const height = width / ratio;
  return {
    x: (image.width - width) * view.x,
    y: (image.height - height) * view.y,
    width,
    height,
  };
}

/** The photo as Instagram will show it: drag to move, the slider to zoom. */
export function PhotoCropper({
  image,
  shape,
  view,
  onShape,
  onView,
  forReel = false,
}: {
  image: ImageBitmap;
  forReel?: boolean;
  shape: Shape;
  view: CropView;
  onShape: (shape: Shape) => void;
  onView: (view: CropView) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; view: CropView } | null>(null);
  const ratio = ratioOf(shape);
  const frameHeight = Math.round(FRAME_WIDTH / ratio);
  // Never zoom in past Instagram's smallest width.
  const fitWidth = Math.min(image.width, image.height * ratio);
  const maxZoom = Math.max(1, Math.min(MAX_ZOOM, fitWidth / MIN_WIDTH));

  // Drawing only: the canvas shows exactly the part that will be posted.
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    const scale = window.devicePixelRatio || 1;
    element.width = Math.round(FRAME_WIDTH * scale);
    element.height = Math.round(frameHeight * scale);
    const area = cropArea(image, ratio, view);
    context.fillStyle = "#fff";
    context.fillRect(0, 0, element.width, element.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, element.width, element.height);
  }, [image, ratio, frameHeight, view]);

  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    const start = drag.current;
    if (!start) return;
    const area = cropArea(image, ratio, start.view);
    // Screen pixels to photo pixels; dragging right shows more of the left.
    const perPixel = area.width / FRAME_WIDTH;
    const spareX = image.width - area.width;
    const spareY = image.height - area.height;
    const clamp = (value: number) => Math.min(1, Math.max(0, value));
    onView({
      ...start.view,
      x: spareX > 0 ? clamp(start.view.x - ((event.clientX - start.x) * perPixel) / spareX) : 0.5,
      y: spareY > 0 ? clamp(start.view.y - ((event.clientY - start.y) * perPixel) / spareY) : 0.5,
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-1.5" role="radiogroup" aria-label="Shape">
        {SHAPES.filter((item) => forReel || !item.reelOnly).map((item) => (
          <button
            key={item.key}
            type="button"
            role="radio"
            aria-checked={shape === item.key}
            onClick={() => onShape(item.key)}
            className={cn(
              "rounded-lg border px-3 py-1 text-xs font-medium transition",
              shape === item.key
                ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                : "border-slate-200 text-slate-600 hover:border-slate-300",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      <canvas
        ref={canvas}
        style={{ width: FRAME_WIDTH, height: frameHeight }}
        className="max-w-full cursor-grab touch-none rounded-lg border border-slate-200 bg-slate-50 active:cursor-grabbing"
        aria-label="Drag to choose the part of the photo to post"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX, y: event.clientY, view };
        }}
        onPointerMove={move}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      />
      <label className="flex items-center gap-3 text-xs text-slate-500">
        Zoom
        <input
          type="range"
          min={1}
          max={maxZoom}
          step={0.01}
          disabled={maxZoom === 1}
          value={Math.min(view.zoom, maxZoom)}
          onChange={(event) => onView({ ...view, zoom: Number(event.target.value) })}
          className="w-48 accent-indigo-600"
        />
      </label>
    </div>
  );
}
