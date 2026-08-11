interface ChromeMemory {
  usedJSHeapSize: number;
  totalJSHeapSize: number;
  jsHeapSizeLimit: number;
}

interface PerformanceWithMemory extends Performance {
  memory?: ChromeMemory;
}

interface PerfSnapshot {
  line1: string;
  line2: string;
  line3: string;
  line4: string;
}

/** Opt-in runtime telemetry: enable with `?perf=1`. */
export function createPerfMonitor() {
  if (new URLSearchParams(window.location.search).get("perf") !== "1") return null;

  const perf = performance as PerformanceWithMemory;
  const overlay = document.createElement("canvas");
  overlay.width = 430;
  overlay.height = 80;
  const overlayCtx = overlay.getContext("2d")!;
  let overlayReady = false;
  let frames = 0;
  let droppedFrames = 0;
  let updateMs = 0;
  let renderMs = 0;
  let frameMs = 0;
  let reportAt = performance.now() + 5000;
  let previousFrameAt = 0;
  let firstUsedHeap = -1;
  let previousUsedHeap = -1;

  const repaintOverlay = (snapshot: PerfSnapshot) => {
    overlayCtx.clearRect(0, 0, overlay.width, overlay.height);
    overlayCtx.fillStyle = "rgba(0, 0, 0, 0.58)";
    overlayCtx.fillRect(0, 0, overlay.width, overlay.height);
    overlayCtx.font = "12px ui-monospace, SFMono-Regular, Menlo, monospace";
    overlayCtx.textAlign = "left";
    overlayCtx.textBaseline = "top";
    overlayCtx.fillStyle = "#ffffff";
    overlayCtx.fillText(snapshot.line1, 8, 8);
    overlayCtx.fillText(snapshot.line2, 8, 24);
    overlayCtx.fillText(snapshot.line3, 8, 40);
    overlayCtx.fillText(snapshot.line4, 8, 56);
    overlayReady = true;
  };

  return {
    frame(now: number, updateDuration: number, renderDuration: number) {
      if (previousFrameAt > 0) {
        const elapsed = now - previousFrameAt;
        frameMs += elapsed;
        if (elapsed > 20) droppedFrames++;
      }
      previousFrameAt = now;
      frames++;
      updateMs += updateDuration;
      renderMs += renderDuration;

      if (now < reportAt) return;
      const windowMs = Math.max(1, frameMs);
      const memory = perf.memory;
      const fps = (frames * 1000 / windowMs).toFixed(1);
      const update = (updateMs / frames).toFixed(3);
      const render = (renderMs / frames).toFixed(3);
      const busy = ((updateMs + renderMs) / windowMs * 100).toFixed(1);
      let heap = "heap unavailable";
      let delta = "used delta unavailable";
      if (memory) {
        if (firstUsedHeap < 0) firstUsedHeap = memory.usedJSHeapSize;
        const used = (memory.usedJSHeapSize / 1048576).toFixed(1);
        const total = (memory.totalJSHeapSize / 1048576).toFixed(1);
        const usedDelta = ((memory.usedJSHeapSize - firstUsedHeap) / 1048576).toFixed(1);
        const usedStep = previousUsedHeap < 0 ? "0.0" : ((memory.usedJSHeapSize - previousUsedHeap) / 1048576).toFixed(1);
        heap = `used ${used}MB total ${total}MB`;
        delta = `used Δstart ${usedDelta}MB Δ5s ${usedStep}MB`;
        previousUsedHeap = memory.usedJSHeapSize;
      }
      repaintOverlay({
        line1: `fps ${fps} dropped ${droppedFrames}`,
        line2: `update ${update}ms render ${render}ms js busy ${busy}%`,
        line3: heap,
        line4: delta,
      });
      frames = 0;
      droppedFrames = 0;
      updateMs = 0;
      renderMs = 0;
      frameMs = 0;
      reportAt = now + 5000;
    },

    draw(ctx: CanvasRenderingContext2D) {
      if (overlayReady) ctx.drawImage(overlay, 12, 96);
    },
  };
}
