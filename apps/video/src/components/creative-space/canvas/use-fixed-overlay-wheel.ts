"use client";

import { useEffect, useRef } from "react";

/** Keep screen-fixed canvas controls out of React Flow's wheel handling. */
export function useFixedOverlayWheel<T extends HTMLElement>(lockScroll = false) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.stopPropagation();
      // Pinch gestures arrive as Ctrl+wheel in Chromium. Without a non-passive
      // listener, the browser zooms the whole page when the pointer is here.
      if (lockScroll || event.ctrlKey || event.metaKey) event.preventDefault();
    };
    const onGesture = (event: Event) => {
      event.stopPropagation();
      event.preventDefault();
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    element.addEventListener("gesturestart", onGesture, { passive: false });
    element.addEventListener("gesturechange", onGesture, { passive: false });
    return () => {
      element.removeEventListener("wheel", onWheel);
      element.removeEventListener("gesturestart", onGesture);
      element.removeEventListener("gesturechange", onGesture);
    };
  }, [lockScroll]);

  return ref;
}
