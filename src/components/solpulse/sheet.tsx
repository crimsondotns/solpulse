import { useEffect, useRef, useState, type ReactNode } from "react";

export function Sheet({ children, short = false, tape = false }: { children: ReactNode; short?: boolean; tape?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pinX, setPinX] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [showX, setShowX] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let lastLeft = el.scrollLeft;
    let scrollTimer = 0;
    let hovering = false;
    let scrolling = false;

    const paint = () => setShowX(hovering || scrolling);
    const measure = () => {
      const overflow = el.scrollWidth - el.clientWidth > 1;
      setPinX(overflow);
      setStuck(overflow && el.scrollLeft > 0);
    };

    const onScroll = () => {
      if (el.scrollLeft === lastLeft) return;
      lastLeft = el.scrollLeft;
      scrolling = true;
      measure();
      paint();
      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => {
        scrolling = false;
        paint();
      }, 700);
    };
    const onEnter = () => {
      hovering = true;
      paint();
    };
    const onLeave = () => {
      hovering = false;
      paint();
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    const watchSized = () => {
      const sized = el.querySelector("table, .tape-grid");
      if (sized) observer.observe(sized);
    };
    watchSized();
    const mutations = new MutationObserver(() => {
      watchSized();
      measure();
    });
    mutations.observe(el, { childList: true, subtree: true });
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("pointerenter", onEnter);
    el.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      mutations.disconnect();
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("pointerenter", onEnter);
      el.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", measure);
      window.clearTimeout(scrollTimer);
    };
  }, []);

  return (
    <div ref={ref} className={`sheet${short ? " sheet-short" : ""}${tape ? " tape" : ""}${pinX ? " pin-x" : ""}${stuck ? " stuck" : ""}${showX ? " show-x" : ""}`}>
      {children}
    </div>
  );
}
