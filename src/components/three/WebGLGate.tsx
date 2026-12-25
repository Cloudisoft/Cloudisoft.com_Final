import { Component, Suspense, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";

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
  defer = "idle",
}: {
  Scene: ComponentType<P & { onFail: () => void; allowSoftware: boolean }>;
  props: P;
  fallback?: ReactNode;
  minWidth?: number;
  /** "idle": after the page has loaded and gone quiet; "visible": once the
   *  spot is within ~900px of the viewport. Either way three.js never competes
   *  with the first paint. */
  defer?: "idle" | "visible";
}) {
  const [ok, setOk] = useState(false);
  const spot = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!canUseWebGL(minWidth)) return;
    let cancelled = false, io: IntersectionObserver | null = null, idle = 0, timer = 0;
    const go = () => { if (!cancelled) setOk(true); };
    if (defer === "visible" && spot.current && "IntersectionObserver" in window) {
      io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io?.disconnect(); go(); } }, { rootMargin: "1600px 0px" });
      io.observe(spot.current);
    } else {
      const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
      const whenIdle = () => { timer = window.setTimeout(() => { idle = ric ? ric(go, { timeout: 1500 }) : window.setTimeout(go, 200); }, 300); };
      if (document.readyState === "complete") whenIdle(); else window.addEventListener("load", whenIdle, { once: true });
    }
    return () => {
      cancelled = true; io?.disconnect(); window.clearTimeout(timer);
      const cic = (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (idle) (cic ? cic(idle) : window.clearTimeout(idle));
    };
  }, [minWidth, defer]);
  const fail = () => {
    setOk(false);
    cached = false;
    try { sessionStorage.setItem("xm_webgl_failed", "1"); } catch { /* ignore */ }
  };
  if (!ok) return <>{fallback}{defer === "visible" && <span ref={spot} aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none" }} />}</>;
  return (
    <Boundary fallback={fallback} onError={fail}>
      <Suspense fallback={fallback}>
        <Scene {...props} onFail={fail} allowSoftware={forced()} />
      </Suspense>
    </Boundary>
  );
}
