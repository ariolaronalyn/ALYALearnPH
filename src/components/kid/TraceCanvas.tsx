"use client";

import { useEffect, useRef, useState } from "react";
import type { TraceItem } from "@/lib/traceCharacters";
import { buildGuideIndex, computeTraceAccuracy } from "@/lib/traceScoring";
import { useAlya } from "@/lib/alya";
import { AlyaStage } from "./AlyaStage";

export type TraceResult = {
  character: string;
  accuracy: number;
  strokeCount: number;
  durationMs: number;
  strokeData: { x: number; y: number }[][];
};

const CANVAS_SIZE = 300;
const COVERAGE_STRIDE = 7; // ~every 6-8px, standing in for the manual's "polyline every ~6px"
const INK_ALPHA_THRESHOLD = 80;

function downsample(points: { x: number; y: number }[], max = 200): { x: number; y: number }[] {
  if (points.length <= max) return points;
  const step = points.length / max;
  return Array.from({ length: max }, (_, i) => points[Math.floor(i * step)]);
}

function drawGuide(ctx: CanvasRenderingContext2D, item: TraceItem, inkColor: string) {
  ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  ctx.fillStyle = inkColor;
  ctx.strokeStyle = inkColor;
  ctx.lineWidth = 18;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const cx = CANVAS_SIZE / 2;
  const cy = CANVAS_SIZE / 2;

  if (item.kind === "shape") {
    ctx.beginPath();
    switch (item.char) {
      case "vertical_line":
        ctx.moveTo(cx, 40);
        ctx.lineTo(cx, CANVAS_SIZE - 40);
        break;
      case "horizontal_line":
        ctx.moveTo(40, cy);
        ctx.lineTo(CANVAS_SIZE - 40, cy);
        break;
      case "curve":
        ctx.moveTo(60, CANVAS_SIZE - 60);
        ctx.quadraticCurveTo(cx, 20, CANVAS_SIZE - 60, CANVAS_SIZE - 60);
        break;
      case "circle":
        ctx.arc(cx, cy, 90, 0, Math.PI * 2);
        break;
      case "zigzag":
        ctx.moveTo(50, 60);
        ctx.lineTo(120, 220);
        ctx.lineTo(180, 60);
        ctx.lineTo(250, 220);
        break;
      case "wave":
        ctx.moveTo(40, cy);
        ctx.quadraticCurveTo(90, cy - 70, cx, cy);
        ctx.quadraticCurveTo(cx + 50, cy + 70, CANVAS_SIZE - 40, cy);
        break;
      case "square":
        ctx.rect(cx - 80, cy - 80, 160, 160);
        break;
      case "triangle":
        ctx.moveTo(cx, cy - 90);
        ctx.lineTo(cx + 90, cy + 70);
        ctx.lineTo(cx - 90, cy + 70);
        ctx.closePath();
        break;
      case "star": {
        const spikes = 5;
        const outerR = 95;
        const innerR = 40;
        for (let i = 0; i < spikes * 2; i++) {
          const r = i % 2 === 0 ? outerR : innerR;
          const angle = (Math.PI / spikes) * i - Math.PI / 2;
          const x = cx + Math.cos(angle) * r;
          const y = cy + Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        break;
      }
    }
    ctx.stroke();
    return;
  }

  const fontSize = item.kind === "name" ? 60 : 180;
  ctx.font = `bold ${fontSize}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(item.char, cx, cy);
}

function buildGuideIndexFromCanvas(ctx: CanvasRenderingContext2D) {
  const imageData = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  return buildGuideIndex(
    (x, y) => imageData.data[(y * CANVAS_SIZE + x) * 4 + 3],
    CANVAS_SIZE,
    COVERAGE_STRIDE,
    INK_ALPHA_THRESHOLD
  );
}

export function TraceCanvas({
  items,
  tolerancePx,
  passAccuracy,
  childName,
  languagePref = "en",
  repeatNudge = false,
  onComplete,
}: {
  items: TraceItem[];
  tolerancePx: number;
  passAccuracy: number;
  childName?: string;
  languagePref?: "en" | "fil";
  repeatNudge?: boolean;
  onComplete: (results: TraceResult[]) => void;
}) {
  const { trigger, lineText, fire } = useAlya(languagePref);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const guideIndexRef = useRef<{ ink: Uint8Array; samples: { x: number; y: number }[] } | null>(null);
  const strokesRef = useRef<{ x: number; y: number }[][]>([]);
  const currentStrokeRef = useRef<{ x: number; y: number }[] | null>(null);
  const startTimeRef = useRef(0);
  const resultsRef = useRef<TraceResult[]>([]);
  // UI Manual §1.2 tokens (globals.css --ink/--sky) — Canvas 2D needs a resolved color string,
  // not a live var() reference, so read them once rather than hardcoding hex here.
  const inkColorRef = useRef("#000000");
  const skyColorRef = useRef("#2563eb");

  const [index, setIndex] = useState(0);
  const [feedback, setFeedback] = useState<{ accuracy: number; passed: boolean } | null>(null);

  const item = items[index];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rootStyles = getComputedStyle(document.documentElement);
    inkColorRef.current = rootStyles.getPropertyValue("--ink").trim() || inkColorRef.current;
    skyColorRef.current = rootStyles.getPropertyValue("--sky").trim() || skyColorRef.current;
    if (index === 0) fire(repeatNudge ? "repeat_nudge" : "session_start", { childName });
    drawGuide(ctx, item, inkColorRef.current);
    guideIndexRef.current = buildGuideIndexFromCanvas(ctx);
    strokesRef.current = [];
    currentStrokeRef.current = null;
    startTimeRef.current = Date.now();
    setFeedback(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, item]);

  function redrawWithStrokes() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.globalAlpha = 0.25; // guide fades once tracing starts, strokes draw on top at full color
    drawGuide(ctx, item, inkColorRef.current);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = skyColorRef.current;
    ctx.lineWidth = 6;
    for (const stroke of strokesRef.current) {
      ctx.beginPath();
      stroke.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
    }
  }

  function getPos(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (feedback) return;
    currentStrokeRef.current = [getPos(e)];
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!currentStrokeRef.current) return;
    const pos = getPos(e);
    const last = currentStrokeRef.current[currentStrokeRef.current.length - 1];
    if (Math.hypot(pos.x - last.x, pos.y - last.y) < 2) return;
    currentStrokeRef.current.push(pos);
    redrawWithStrokes();
    // draw the in-progress stroke too
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx && currentStrokeRef.current.length > 1) {
      ctx.strokeStyle = skyColorRef.current;
      ctx.lineWidth = 6;
      ctx.beginPath();
      currentStrokeRef.current.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
    }
  }

  function handlePointerUp() {
    if (!currentStrokeRef.current) return;
    strokesRef.current.push(downsample(currentStrokeRef.current));
    currentStrokeRef.current = null;
  }

  function handleDone() {
    const guideIndex = guideIndexRef.current;
    if (!guideIndex) return;
    const allPoints = strokesRef.current.flat();
    if (allPoints.length === 0) return;

    const accuracy = computeTraceAccuracy({
      tracedPoints: allPoints,
      guideInk: guideIndex.ink,
      guideSamples: guideIndex.samples,
      tolerancePx,
      size: CANVAS_SIZE,
    });
    const passed = accuracy >= passAccuracy;

    resultsRef.current.push({
      character: item.char,
      accuracy,
      strokeCount: strokesRef.current.length,
      durationMs: Date.now() - startTimeRef.current,
      strokeData: strokesRef.current,
    });
    setFeedback({ accuracy, passed });

    setTimeout(() => {
      if (index + 1 < items.length) {
        setIndex(index + 1);
      } else {
        fire("session_end", { childName });
        onComplete(resultsRef.current);
      }
    }, 900);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center gap-4 p-6">
      <p className="text-sm text-gray-500">
        Character {index + 1} of {items.length}
      </p>
      <p className="text-lg font-semibold">
        {item.kind === "name" ? `Trace your name!` : `Trace it!`}
      </p>

      <canvas
        ref={canvasRef}
        width={CANVAS_SIZE}
        height={CANVAS_SIZE}
        className="touch-none rounded-lg border-2 border-gray-300 bg-white"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      />

      {feedback ? (
        <p className={feedback.passed ? "text-lg text-green-600" : "text-lg text-gray-500"}>
          {feedback.passed ? `Wow! Beautiful! (${feedback.accuracy}%)` : `Nice try! (${feedback.accuracy}%)`}
        </p>
      ) : (
        <button type="button" onClick={handleDone} className="rounded bg-black px-4 py-2 text-sm font-medium text-white">
          Done tracing
        </button>
      )}

      <AlyaStage trigger={trigger} lineText={lineText} compact />
    </main>
  );
}
