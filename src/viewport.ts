import { useLayoutEffect, useRef, useState } from "react";

// Decky may render the plugin below a title bar, inside a clipped scroll panel.
// Only measure the space it gives us. Do not change any Steam layout or scroll styles.
export function usePanelSpace(active: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || !active) return;
    const clips: HTMLElement[] = [];
    for (let p = node.parentElement; p; p = p.parentElement) {
      if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowY)) clips.push(p);
    }
    function fit() {
      if (!node?.offsetWidth) return;
      const box = node.getBoundingClientRect();
      const scale = box.width / node.offsetWidth;
      if (scale < 0.1) return;
      let bottom = window.innerHeight;
      for (const p of clips) {
        if (p.clientHeight) bottom = Math.min(bottom, p.getBoundingClientRect().bottom);
      }
      const height = Math.floor((bottom - Math.max(0, box.top)) / scale);
      if (height > 0) node.style.setProperty("--space", height + "px");
    }
    const observer = new ResizeObserver(fit);
    clips.forEach(p => observer.observe(p));
    window.addEventListener("resize", fit);
    fit();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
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
