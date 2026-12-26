import { useLayoutEffect, useRef, useState } from "react";

const px = (value: string) => Number.parseFloat(value) || 0;

// Decky may render the plugin below a title bar, inside a clipped scroll panel.
// Only measure the space it gives us. Do not change any Steam layout or scroll styles.
export function usePanelSpace(active: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || !active) return;
    // Steam can mount Quick Access in a different window from its 1x1 SharedJSContext.
    const view = node.ownerDocument.defaultView;
    if (!view) return;
    const parents: HTMLElement[] = [];
    for (let p = node.parentElement; p; p = p.parentElement) parents.push(p);
    let previous = 0, previousPadding = -1;
    const fit = () => {
      if (!node.offsetWidth) return;
      const box = node.getBoundingClientRect();
      const scale = box.width / node.offsetWidth;
      if (scale < 0.1) return;
      // Rectangles are in screen pixels. Insets and scroll offsets are in CSS
      // pixels. Measure from the unscrolled origin even on a return from History.
      let room = Infinity, below = 0, scrolled = 0, panelPadding = 0;
      for (const p of parents) {
        const css = view.getComputedStyle(p);
        scrolled += p.scrollTop || 0;
        // Only padding inside the first scrollport is available to draw into.
        // Keep the scrollport's own insets, borders and margins untouched.
        const padding = px(css.paddingBottom);
        if (room === Infinity && css.overflowY === "visible") panelPadding += padding;
        below += padding + px(css.borderBottomWidth);
        if (p.clientHeight && /auto|scroll|hidden|clip/.test(css.overflowY)) {
          room = Math.min(room, (p.getBoundingClientRect().bottom - box.top) / scale - scrolled - below);
        }
        below += px(css.marginBottom);
      }
      const top = Math.max(0, box.top / scale + scrolled);
      const height = Math.floor(Math.min(room, view.innerHeight / scale - top - below));
      if (height > 0 && (height !== previous || panelPadding !== previousPadding)) {
        previous = height;
        previousPadding = panelPadding;
        node.style.setProperty("--space", height + "px");
        node.style.setProperty("--panel-padding", panelPadding + "px");
      }
    };
    const observer = new view.ResizeObserver(fit);
    parents.forEach(p => observer.observe(p));
    view.addEventListener("resize", fit);
    fit();
    return () => {
      observer.disconnect();
      view.removeEventListener("resize", fit);
    };
  }, [active]);
  return ref;
}

// A streamed answer may grow several times per second. Follow it only while the
// reader is at the bottom. Moving up with a trigger or touch pauses the follow.
export function useTranscript(active: boolean, approval: string | undefined, offset: number, mode?: string) {
  const feed = useRef<HTMLDivElement>(null);
  const items = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const [away, setAway] = useState(false);
  function latest() {
    follow.current = true;
    setAway(false);
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }
  useLayoutEffect(() => {
    const box = feed.current;
    if (!active || !box) return;
    if (approval) { box.scrollTop = 0; return; }
    const contents = items.current;
    if (!contents) return;
    if (offset) box.scrollTop = 0;
    else latest();
    // A layout change can dispatch scroll *before* ResizeObserver fires.
    // Keep an existing bottom anchor in that case instead of treating it as input.
    let lastHeight = box.clientHeight, lastTotal = box.scrollHeight;
    const track = () => {
      const height = box.clientHeight, total = box.scrollHeight;
      if (follow.current && (height !== lastHeight || total !== lastTotal)) box.scrollTop = total;
      lastHeight = height;
      lastTotal = total;
      const near = total - box.scrollTop - height < 12;
      follow.current = !offset && near;
      setAway(!offset && !near);
    };
    const resize = new ResizeObserver(track);
    track();
    resize.observe(box);
    resize.observe(contents);
    box.addEventListener("scroll", track);
    return () => {
      resize.disconnect();
      box.removeEventListener("scroll", track);
    };
  }, [active, approval, offset, mode]);
  return { feed, items, latest, away };
}
