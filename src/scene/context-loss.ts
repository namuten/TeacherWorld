/** If a lost WebGL context is not restored within this time, the workspace gives up (fallback). */
export const CONTEXT_RESTORE_TIMEOUT_MS = 5000;

export interface ContextLossHandlers {
  readonly onLost: () => void;
  /** Context is back: three re-uploads lazily, but the demand frameloop needs a frame request. */
  readonly onRestored: () => void;
  /** Not restored in time: the host should show its WebGL-unavailable fallback. */
  readonly onGiveUp: () => void;
  readonly invalidate: () => void;
  readonly timeoutMs?: number;
}

/**
 * Watches a WebGL canvas for context loss (Stage 6, A01-12; seen in WebKit / Firefox / Chromium
 * via WEBGL_lose_context, and on tablets under memory pressure). `preventDefault` on loss allows
 * the browser to restore; on restore the frame is re-requested — without it a demand frameloop
 * stays blank until the next interaction. Returns the unsubscribe function.
 */
export function watchContextLoss(canvas: HTMLCanvasElement, h: ContextLossHandlers): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const clear = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  const lost = (e: Event) => {
    e.preventDefault();
    h.onLost();
    clear();
    timer = setTimeout(() => {
      timer = null;
      h.onGiveUp();
    }, h.timeoutMs ?? CONTEXT_RESTORE_TIMEOUT_MS);
  };
  const restored = () => {
    clear();
    h.invalidate();
    h.onRestored();
  };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);
  return () => {
    clear();
    canvas.removeEventListener('webglcontextlost', lost);
    canvas.removeEventListener('webglcontextrestored', restored);
  };
}
