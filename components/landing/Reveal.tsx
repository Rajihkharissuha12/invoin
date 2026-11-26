"use client";

import { useCallback, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "section" | "header" | "li" | "article";
};

export default function Reveal({
  children,
  className = "",
  delay = 0,
  as: Tag = "div",
}: Props) {
  const setRef = useCallback(
    (el: HTMLElement | null) => {
      if (!el) return;
      if (
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        el.classList.add("is-in");
        return;
      }
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const target = entry.target as HTMLElement;
              target.style.transitionDelay = `${delay}ms`;
              target.classList.add("is-in");
              io.unobserve(entry.target);
            }
          });
        },
        { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
      );
      io.observe(el);
    },
    [delay],
  );

  const Component = Tag as React.ElementType;
  return (
    <Component ref={setRef} className={`reveal ${className}`}>
      {children}
    </Component>
  );
}
