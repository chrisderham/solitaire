import { describe, expect, it } from 'vitest';
import { DRAG_PX, TAP_PX, slid, stillTap } from './tap';

/** Something on the table with its corner at (100, 100). */
function thing(width: number, height: number): Element {
  const box = { left: 100, top: 100, right: 100 + width, bottom: 100 + height };
  return { getBoundingClientRect: () => box } as unknown as Element;
}

const at = (clientX: number, clientY: number) => ({ clientX, clientY });

describe('what counts as a tap', () => {
  it('measures the slide in a straight line', () => {
    expect(slid({ x: 10, y: 20 }, at(13, 24))).toBe(5);
  });

  it('forgives a short slide, wherever it ends', () => {
    const press = { x: 104, y: 104 };
    expect(stillTap(press, at(104, 104))).toBe(true);
    expect(stillTap(press, at(104 - TAP_PX, 104))).toBe(true);
    expect(stillTap(press, at(104 - TAP_PX, 104), thing(40, 40))).toBe(true);
  });

  it('forgives a longer one that is still over the thing pressed', () => {
    const press = { x: 110, y: 110 };
    expect(stillTap(press, at(195, 195), thing(100, 100))).toBe(true);
    expect(stillTap(press, at(195, 195))).toBe(false);
  });

  it('lets a finger slide off to change its mind', () => {
    const press = { x: 150, y: 150 };
    expect(stillTap(press, at(150, 230), thing(100, 100))).toBe(false);
    expect(stillTap(press, at(60, 150), thing(100, 100))).toBe(false);
    expect(stillTap(press, at(190, 150), null)).toBe(false);
  });

  it('starts to drag before a slide is too long for a tap', () => {
    expect(DRAG_PX).toBeLessThan(TAP_PX);
  });
});
