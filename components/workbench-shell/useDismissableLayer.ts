"use client";

import { useEffect, useRef } from "react";
import { useEscapeLayer } from "../ui/useModalDismiss";

export function useDismissableLayer<T extends HTMLElement>(open: boolean, onClose: () => void) {
  const ref = useRef<T>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const isTop = useEscapeLayer(open, () => {
    const trigger = ref.current?.querySelector<HTMLElement>('button[aria-expanded="true"]');
    close.current();
    trigger?.focus({ preventScroll: true });
  });

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (isTop() && !ref.current?.contains(event.target as Node)) close.current();
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isTop, open]);

  return ref;
}
