/**
 * True when the browser can create a **WebGL2** context. three ≥ r163 (we ship 0.187) renders with
 * WebGL2 only, so a WebGL1-only browser (e.g. Safari before iOS 15) must get the friendly
 * fallback instead of a renderer error (Stage 6, A01-12).
 */
export function hasWebGL(doc: Document = document): boolean {
  try {
    return !!doc.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}
