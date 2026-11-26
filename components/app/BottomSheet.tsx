"use client";

import { Drawer } from "vaul";
import type { ReactNode } from "react";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title?: string;
  description?: string;
  children: ReactNode;
};

export default function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: Props) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[2px]" />
        <Drawer.Content
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[85dvh] max-w-[560px] flex-col rounded-t-2xl border border-line bg-paper text-ink shadow-[0_-20px_40px_-20px_rgba(11,13,16,0.25)] outline-none"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          <div className="flex justify-center pb-2 pt-3">
            <span
              aria-hidden
              className="h-1 w-10 rounded-full bg-line-strong"
            />
          </div>
          {(title || description) && (
            <div className="px-5 pb-3">
              {title && (
                <Drawer.Title className="text-[16px] font-semibold tracking-[-0.01em] text-ink">
                  {title}
                </Drawer.Title>
              )}
              {description && (
                <Drawer.Description className="mt-1 text-[13px] text-ink-3">
                  {description}
                </Drawer.Description>
              )}
            </div>
          )}
          <div className="flex-1 overflow-y-auto px-5 pb-4">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
