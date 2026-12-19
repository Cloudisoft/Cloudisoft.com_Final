import { Component, Suspense, useEffect, useState, type ComponentType, type ReactNode } from "react";

/* Same approach as VYOMIRA's HeroVisual: WebGL only for capable browsers,
   loaded lazily (three.js never blocks first paint), and any GL error is
   contained and swapped for a CSS fallback. `?xm3d=1` forces it on for QA. */

let cached: boolean | null = null;
const forced = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("xm3d") === "1";

export function canUseWebGL(minWidth = 0): boolean {
  if (forced()) return true;
  if (cached === null) {
    try {
      if (sessionStorage.getItem("xm_webgl_failed") === "1") return (cached = false);
    } catch { /* ignore */ }
    let gl = false;
    try {
      const c = document.createElement("canvas");
      const ctx = (c.getContext("webgl2", { failIfMajorPerformanceCaveat: true }) ||
        c.getContext("webgl", { failIfMajorPerformanceCaveat: true })) as WebGLRenderingContext | null;
      gl = Boolean(ctx);
      ctx?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch { gl = false; }
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    cached = gl && !nav.connection?.saveData && (nav.deviceMemory ?? 8) >= 4 && (navigator.hardwareConcurrency ?? 8) >= 4;
  }
  return cached && window.matchMedia(`(min-width: ${minWidth}px)`).matches;
}

class Boundary extends Component<{ children: ReactNode; fallback: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export default function WebGLGate<P extends object>({
  Scene,
  props,
  fallback = null,
  minWidth = 0,
}: {
  Scene: ComponentType<P & { onFail: () => void; allowSoftware: boolean }>;
  props: P;
  fallback?: ReactNode;
  minWidth?: number;
}) {
  const [ok, setOk] = useState(false);
  useEffect(() => setOk(canUseWebGL(minWidth)), [minWidth]);
  const fail = () => {
    setOk(false);
    cached = false;
    try { sessionStorage.setItem("xm_webgl_failed", "1"); } catch { /* ignore */ }
  };
  if (!ok) return <>{fallback}</>;
  return (
    <Boundary fallback={fallback} onError={fail}>
      <Suspense fallback={fallback}>
        <Scene {...props} onFail={fail} allowSoftware={forced()} />
      </Suspense>
    </Boundary>
  );
}
