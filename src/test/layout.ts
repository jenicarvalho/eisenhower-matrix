// jsdom has no layout, so every element measures as an empty box at 0,0. This stands
// in for where the browser puts the Inbox and the Quadrants on screen, a system
// boundary, so keyboard moves can follow the arrows. Other elements keep jsdom's box.

type Box = { left: number; top: number; width: number; height: number };

/** The lists in the order the page renders them. */
type ListBoxes = [inbox: Box, doBox: Box, schedule: Box, delegate: Box, eliminate: Box];

const LAYOUTS: Record<"desktop" | "tablet" | "stacked", ListBoxes> = {
  // The Inbox column on the left, a short one, and the 2×2 Matrix on the right.
  desktop: [
    { left: 0, top: 0, width: 340, height: 200 },
    { left: 356, top: 0, width: 360, height: 224 },
    { left: 732, top: 0, width: 360, height: 224 },
    { left: 356, top: 240, width: 360, height: 224 },
    { left: 732, top: 240, width: 360, height: 224 },
  ],
  // A tablet: the Inbox across the top, the 2×2 Matrix below it.
  tablet: [
    { left: 0, top: 0, width: 736, height: 200 },
    { left: 0, top: 216, width: 360, height: 224 },
    { left: 376, top: 216, width: 360, height: 224 },
    { left: 0, top: 456, width: 360, height: 224 },
    { left: 376, top: 456, width: 360, height: 224 },
  ],
  // A phone: one column, top to bottom.
  stacked: [
    { left: 0, top: 0, width: 360, height: 200 },
    { left: 0, top: 216, width: 360, height: 224 },
    { left: 0, top: 456, width: 360, height: 224 },
    { left: 0, top: 696, width: 360, height: 224 },
    { left: 0, top: 936, width: 360, height: 224 },
  ],
};

const jsdomRect = Element.prototype.getBoundingClientRect;

export function installLayout(layout: keyof typeof LAYOUTS) {
  const boxes = LAYOUTS[layout];
  Element.prototype.getBoundingClientRect = function getBoundingClientRect(this: Element) {
    // The Inbox and each Quadrant is a section named by its heading.
    const lists = [...document.querySelectorAll("main section[aria-labelledby]")];
    const box = boxes[lists.indexOf(this)];
    if (!box) return jsdomRect.call(this);
    const { left, top, width, height } = box;
    const rect = {
      left,
      top,
      width,
      height,
      x: left,
      y: top,
      right: left + width,
      bottom: top + height,
    };
    return { ...rect, toJSON: () => rect };
  };
}
