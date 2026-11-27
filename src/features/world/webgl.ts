/** True when a WebGL context can be created without a major performance caveat. */
export function detectWebGL(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const opts = { failIfMajorPerformanceCaveat: true } as WebGLContextAttributes;
    const gl = (canvas.getContext("webgl2", opts) || canvas.getContext("webgl", opts)) as WebGLRenderingContext | null;
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const LITE_KEY = "badryah:lite-mode";
export function readLitePreference(): boolean | null {
  try {
    const v = window.localStorage.getItem(LITE_KEY);
    return v === null ? null : v === "1";
  } catch {
    return null;
  }
}
export function writeLitePreference(lite: boolean) {
  try {
    window.localStorage.setItem(LITE_KEY, lite ? "1" : "0");
  } catch {
    // storage unavailable (private mode); preference just isn't remembered
  }
}
