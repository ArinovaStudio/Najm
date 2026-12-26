"use client";

import {
  useState,
  type PointerEvent as ReactPointerEvent,
  type TouchEvent as ReactTouchEvent,
} from "react";

export function useBottomSheetResize(initialHeight = 72, minHeight = 40, maxHeight = 86) {
  const [height, setHeight] = useState(initialHeight);

  const beginResize = (startY: number, input: "pointer" | "touch") => {
    const startHeight = height;
    const updateHeight = (clientY: number) => {
      if (!window.innerHeight) return;
      const delta = ((startY - clientY) / window.innerHeight) * 100;
      setHeight(Math.max(minHeight, Math.min(maxHeight, Math.round(startHeight + delta))));
    };
    const onPointerMove = (event: PointerEvent) => updateHeight(event.clientY);
    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!touch) return;
      event.preventDefault();
      updateHeight(touch.clientY);
    };
    const stop = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", stop);
      window.removeEventListener("touchcancel", stop);
    };

    if (input === "pointer") {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("pointerup", stop, { once: true });
      window.addEventListener("pointercancel", stop, { once: true });
    } else {
      window.addEventListener("touchmove", onTouchMove, { passive: false });
      window.addEventListener("touchend", stop, { once: true });
      window.addEventListener("touchcancel", stop, { once: true });
    }
  };

  return {
    height,
    handleProps: {
      onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
        if (event.pointerType === "touch") return;
        beginResize(event.clientY, "pointer");
        event.preventDefault();
      },
      onTouchStart: (event: ReactTouchEvent<HTMLElement>) => {
        const touch = event.touches[0];
        if (!touch) return;
        beginResize(touch.clientY, "touch");
        event.preventDefault();
      },
      onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
        if (event.key === "ArrowUp") setHeight((current) => Math.min(maxHeight, current + 4));
        if (event.key === "ArrowDown") setHeight((current) => Math.max(minHeight, current - 4));
      },
    },
  };
}
