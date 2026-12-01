import { TouchSensor } from "@dnd-kit/core";

/**
 * dnd-kit's TouchSensor, except that a drag survives the browser's toolbars showing or hiding.
 *
 * dnd-kit cancels a drag on any window resize. iOS Safari resizes the window, in height only, each time its toolbars
 * collapse or come back: when the page scrolls under the finger, or when dnd-kit scrolls it as a Card nears an edge.
 * The Card then drops back where it was, as if it could not be dragged. While a finger is down, a resize that keeps
 * the width is held back from dnd-kit; turning the device changes the width and still cancels the drag.
 */
export class ToolbarProofTouchSensor extends TouchSensor {
  static setup(): () => void {
    const teardown = TouchSensor.setup();
    let touching = false;
    let width = window.innerWidth;

    function onTouchStart() {
      touching = true;
      width = window.innerWidth;
    }
    function onTouchEnd(event: Event) {
      touching = ((event as TouchEvent).touches?.length ?? 0) > 0;
    }
    // Registered when the Board mounts, before any drag listens to the window, so it runs first and can stop the rest.
    function onResize(event: Event) {
      if (touching && window.innerWidth === width) event.stopImmediatePropagation();
    }

    window.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
    window.addEventListener("touchend", onTouchEnd, { capture: true, passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { capture: true, passive: true });
    window.addEventListener("resize", onResize, { capture: true });
    return () => {
      teardown();
      window.removeEventListener("touchstart", onTouchStart, { capture: true });
      window.removeEventListener("touchend", onTouchEnd, { capture: true });
      window.removeEventListener("touchcancel", onTouchEnd, { capture: true });
      window.removeEventListener("resize", onResize, { capture: true });
    };
  }
}
