import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToolbarProofTouchSensor } from "./touchSensor";

describe("ToolbarProofTouchSensor", () => {
  let teardown: () => void;
  // Stands for dnd-kit's own listener, added to the window once a drag has started.
  const cancelDrag = vi.fn();

  function resizeTo(width: number) {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
    window.dispatchEvent(new Event("resize"));
  }

  beforeEach(() => {
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
    teardown = ToolbarProofTouchSensor.setup();
    window.addEventListener("resize", cancelDrag);
  });

  afterEach(() => {
    window.removeEventListener("resize", cancelDrag);
    teardown();
    cancelDrag.mockClear();
  });

  it("keeps a touch drag going when only the height changes (iOS toolbars)", () => {
    document.body.dispatchEvent(new Event("touchstart", { bubbles: true }));
    resizeTo(390);
    expect(cancelDrag).not.toHaveBeenCalled();
  });

  it("still cancels a touch drag when the width changes (the device turns)", () => {
    document.body.dispatchEvent(new Event("touchstart", { bubbles: true }));
    resizeTo(844);
    expect(cancelDrag).toHaveBeenCalledOnce();
  });

  it("lets resizes through when no finger is down", () => {
    document.body.dispatchEvent(new Event("touchstart", { bubbles: true }));
    document.body.dispatchEvent(new Event("touchend", { bubbles: true }));
    resizeTo(390);
    expect(cancelDrag).toHaveBeenCalledOnce();
  });

  it("stops holding resizes back once torn down", () => {
    teardown();
    document.body.dispatchEvent(new Event("touchstart", { bubbles: true }));
    resizeTo(390);
    expect(cancelDrag).toHaveBeenCalledOnce();
    teardown = ToolbarProofTouchSensor.setup();
  });
});
