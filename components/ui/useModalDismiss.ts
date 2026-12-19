"use client";

import { useCallback, useEffect, useRef, type KeyboardEvent as ReactKeyEvent, type MouseEvent } from "react";
import { isComposingKey } from "../../lib/keyboard";

const layers: symbol[] = [];

/** 下拉菜单、抽屉和对话框共用层级。回调更新时不改变打开顺序。 */
export function useEscapeLayer(enabled: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const id = useRef(Symbol("layer"));
  const isTop = useCallback(() => layers[layers.length - 1] === id.current, []);

  useEffect(() => {
    if (!enabled) return;
    const token = id.current;
    layers.push(token);
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || isComposingKey(event) || !isTop()) return;
      event.preventDefault();
      event.stopPropagation();
      closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      const index = layers.indexOf(token);
      if (index !== -1) layers.splice(index, 1);
      document.removeEventListener("keydown", onKey);
    };
  }, [enabled, isTop]);
  return isTop;
}

function focusable(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLElement>(
    'a[href], button, input, textarea, select, [tabindex], [contenteditable="true"]',
  )).filter((el) => el.tabIndex >= 0 && !el.matches(":disabled") &&
    !el.closest('[inert], [aria-hidden="true"]') && el.getClientRects().length > 0 &&
    getComputedStyle(el).visibility === "visible");
}

export function containTab(event: ReactKeyEvent<HTMLElement>) {
  if (event.key !== "Tab" || event.defaultPrevented || !event.currentTarget.contains(event.target as Node)) return;
  const items = focusable(event.currentTarget);
  const current = items.indexOf(document.activeElement as HTMLElement);
  if (!items.length || current < 0 || (event.shiftKey ? current === 0 : current === items.length - 1)) {
    event.preventDefault();
    const next = event.shiftKey ? items[items.length - 1] : items[0];
    (next ?? event.currentTarget).focus();
  }
}

/** 弹窗打开时移入焦点，关闭后回到发起操作的控件。键盘导航留在当前弹窗内。 */
export function useModalDismiss<T extends HTMLElement = HTMLDivElement>(onClose: () => void, enabled = true) {
  const ref = useRef<T>(null);
  const isTop = useEscapeLayer(enabled, onClose);
  useEffect(() => {
    const root = ref.current;
    if (!enabled || !root) return;
    const previous = document.activeElement;
    if (!root.contains(previous)) {
      const initial = root.querySelector<HTMLElement>("[data-initial-focus]") ?? focusable(root)[0] ?? root;
      initial.focus({ preventScroll: true });
    }
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected &&
          (root.contains(document.activeElement) || document.activeElement === document.body)) {
        previous.focus({ preventScroll: true });
      }
    };
  }, [enabled]);

  // 按下和松开的位置可能不同，例如拖选文字时移出内容区。
  const onMouseDown = (event: MouseEvent) => {
    if (event.target === event.currentTarget && isTop()) onClose();
  };
  return { ref, tabIndex: -1, onMouseDown, onKeyDown: containTab };
}
