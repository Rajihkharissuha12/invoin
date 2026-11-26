"use client";

import { useEffect, useRef, useState } from "react";

const A4_W = 794;
const A4_H = 1123;

export default function A4Preview({
  html,
  title = "Pratinjau invoice",
  className = "",
}: {
  html: string;
  title?: string;
  className?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.45);
  const [contentHeight, setContentHeight] = useState(A4_H);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    const update = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setScale(Math.min(w / A4_W, 1));
      }
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={wrapRef}
      className={`relative w-full overflow-hidden rounded-xl border border-line bg-white shadow-sm ${className}`}
      style={{ height: Math.round(contentHeight * scale) }}
    >
      <iframe
        title={title}
        srcDoc={html}
        sandbox=""
        onLoad={(e) => {
          try {
            const doc = (e.currentTarget as HTMLIFrameElement).contentDocument;
            if (doc?.body) {
              const h = Math.max(
                A4_H,
                doc.body.scrollHeight,
                doc.documentElement.scrollHeight,
              );
              setContentHeight(h);
            }
          } catch {}
        }}
        className="pointer-events-none block border-0"
        style={{
          width: A4_W,
          height: contentHeight,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          colorScheme: "light",
        }}
      />
    </div>
  );
}
