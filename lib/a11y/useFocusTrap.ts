"use client";

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  "[contenteditable='true']",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

export function getFocusableElements(
  container: HTMLElement | null
): HTMLElement[] {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
  ).filter((element) => {
    if (element.hasAttribute("disabled") || element.hidden) return false;
    if (element.getAttribute("aria-hidden") === "true") return false;
    if (element.getAttribute("tabindex") === "-1") return false;
    return !element.closest("[inert]");
  });
}

export interface FocusTrapOptions {
  active?: boolean;
  onEscape?: () => void;
  initialFocus?: string | RefObject<HTMLElement | null>;
  restoreFocus?: boolean;
}

export function useFocusTrap<T extends HTMLElement = HTMLDivElement>({
  active = true,
  onEscape,
  initialFocus,
  restoreFocus = true,
}: FocusTrapOptions = {}) {
  const containerRef = useRef<T | null>(null);
  const onEscapeRef = useRef(onEscape);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  onEscapeRef.current = onEscape;

  useEffect(() => {
    if (!active) return;
    const container = containerRef.current;
    if (!container) return;

    const activeElement = document.activeElement;
    previousFocusRef.current =
      activeElement instanceof HTMLElement && activeElement !== document.body
        ? activeElement
        : null;

    function focusFirst() {
      if (!container) return;
      const preferred =
        typeof initialFocus === "string"
          ? container.querySelector<HTMLElement>(initialFocus)
          : initialFocus?.current;
      if (preferred && typeof preferred.focus === "function") {
        preferred.focus();
        return;
      }
      const focusable = getFocusableElements(container);
      const first = focusable[0];
      if (first) {
        first.focus();
        return;
      }
      container.setAttribute("tabindex", "-1");
      container.focus();
    }

    focusFirst();

    function handleKeyDown(event: KeyboardEvent) {
      if (!container) return;
      if (event.key === "Escape") {
        if (onEscapeRef.current) {
          event.preventDefault();
          onEscapeRef.current();
        }
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = getFocusableElements(container);
      if (focusable.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        event.preventDefault();
        container.focus();
        return;
      }
      const current = document.activeElement;
      const focusIsInside =
        current instanceof HTMLElement && container.contains(current);

      if (event.shiftKey) {
        if (!focusIsInside || current === first || current === container) {
          event.preventDefault();
          last.focus();
        }
        return;
      }

      if (!focusIsInside || current === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      const previous = previousFocusRef.current;
      if (
        restoreFocus &&
        previous &&
        document.contains(previous) &&
        typeof previous.focus === "function"
      ) {
        previous.focus();
      }
    };
  }, [active, initialFocus, restoreFocus]);

  return containerRef;
}
