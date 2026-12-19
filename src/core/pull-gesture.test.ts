import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createPullGesture, DECIDE_DISTANCE, PULL_DISTANCE } from './pull-gesture.ts';

/** Moves the finger through the points (all at the top of the page) and lifts it; true = refresh. */
function swipe(points: [number, number][], atTop = true): boolean {
  const gesture = createPullGesture();
  gesture.start(100, 100);
  for (const [x, y] of points) gesture.move(100 + x, 100 + y, atTop);
  return gesture.end();
}

describe('pull down to refresh (VR-04)', () => {
  it('refreshes after a pull straight down past the distance', () => {
    expect(swipe([[0, 20], [2, 50], [3, PULL_DISTANCE]])).toBe(true);
  });

  it('does not refresh a pull released before the distance', () => {
    expect(swipe([[0, 20], [0, PULL_DISTANCE - 1]])).toBe(false);
  });

  it('shows nothing until the direction is decided, then the distance pulled', () => {
    const gesture = createPullGesture();
    gesture.start(0, 0);
    expect(gesture.move(2, DECIDE_DISTANCE - 1, true)).toBeNull();
    expect(gesture.move(2, 30, true)).toBe(30);
    expect(gesture.move(2, -5, true)).toBe(0); // back above the start: nothing to show, still the same pull
  });

  it('never refreshes a swipe that starts sideways, however far it then goes down (the category row)', () => {
    expect(swipe([[-12, 3], [-40, 40], [-60, 150]])).toBe(false);
  });

  it('never refreshes a diagonal swipe that is as much sideways as down', () => {
    expect(swipe([[10, 10], [30, 80]])).toBe(false);
  });

  it('never refreshes a touch that starts upwards (a scroll)', () => {
    expect(swipe([[0, -12], [0, 120]])).toBe(false);
  });

  it('stops when the page scrolls during the touch', () => {
    const gesture = createPullGesture();
    gesture.start(0, 0);
    gesture.move(0, 30, true);
    expect(gesture.move(0, 90, false)).toBeNull();
    expect(gesture.end()).toBe(false);
  });

  it('starts again with each touch; a cancelled touch does not refresh', () => {
    const gesture = createPullGesture();
    gesture.start(0, 0);
    gesture.move(30, 0, true); // sideways
    gesture.end();
    gesture.start(0, 0);
    gesture.move(0, 90, true);
    gesture.cancel();
    expect(gesture.end()).toBe(false);
    gesture.start(0, 0);
    gesture.move(0, 90, true);
    expect(gesture.end()).toBe(true);
  });

  it('a move without a touch start does nothing', () => {
    const gesture = createPullGesture();
    expect(gesture.move(0, 200, true)).toBeNull();
    expect(gesture.end()).toBe(false);
  });

  it('whatever the path, a refresh needs a first move mostly down and the end far enough down (property)', () => {
    const point = fc.tuple(fc.integer({ min: -200, max: 200 }), fc.integer({ min: -200, max: 200 }));
    fc.assert(
      fc.property(fc.array(point, { minLength: 1, maxLength: 12 }), (points) => {
        const refreshed = swipe(points);
        const first = points.find(([x, y]) => Math.max(Math.abs(x), Math.abs(y)) >= DECIDE_DISTANCE);
        const last = points.at(-1)!;
        const expected = first !== undefined && first[1] > Math.abs(first[0]) && last[1] >= PULL_DISTANCE;
        expect(refreshed).toBe(expected);
      }),
      { numRuns: 500 },
    );
  });
});
