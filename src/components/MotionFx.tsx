import { useEffect, useRef } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

/* Site-wide feel, modelled on VYOMIRA:
   - inertial smooth scrolling for mouse/trackpad (touch keeps native momentum)
   - [data-magnetic] elements lean toward the cursor on a spring
   - a warm candle-light glow trails the cursor */
export default function MotionFx() {
  const glow = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!fine) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const lenis = new Lenis({
      autoRaf: true,
      duration: calm ? 0.7 : 1.15,
      easing: (t) => 1 - Math.pow(1 - t, 4),
      wheelMultiplier: 0.95,
      anchors: { offset: -80 },
    });

    // cursor glow (spring-follow)
    let gx = -600, gy = -600, tx = -600, ty = -600, raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      gx += (tx - gx) * 0.12; gy += (ty - gy) * 0.12;
      if (glow.current) glow.current.style.transform = `translate3d(${gx - 260}px, ${gy - 260}px, 0)`;
      for (const m of mags) {
        m.x += (m.tx - m.x) * 0.18; m.y += (m.ty - m.y) * 0.18;
        m.el.style.translate = `${m.x.toFixed(2)}px ${m.y.toFixed(2)}px`;
      }
    };

    // magnetic buttons
    type Mag = { el: HTMLElement; x: number; y: number; tx: number; ty: number };
    let mags: Mag[] = [];
    const collect = () => {
      mags = Array.from(document.querySelectorAll<HTMLElement>("[data-magnetic]")).map((el) => ({ el, x: 0, y: 0, tx: 0, ty: 0 }));
    };
    collect();
    const mo = new MutationObserver(() => collect());
    mo.observe(document.body, { childList: true, subtree: true });

    const move = (e: PointerEvent) => {
      tx = e.clientX; ty = e.clientY;
      glow.current?.classList.add("is-on");
      if (calm) return;
      for (const m of mags) {
        const r = m.el.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const dx = e.clientX - cx, dy = e.clientY - cy;
        const near = Math.abs(dx) < r.width / 2 + 40 && Math.abs(dy) < r.height / 2 + 30;
        m.tx = near ? dx * 0.28 : 0; m.ty = near ? dy * 0.35 : 0;
      }
    };
    const leave = () => glow.current?.classList.remove("is-on");
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    raf = requestAnimationFrame(loop);

    return () => {
      lenis.destroy(); mo.disconnect(); cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);

  return <div ref={glow} className="xm-cursor-glow" aria-hidden="true" />;
}
