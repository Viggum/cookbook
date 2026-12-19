/**
 * Keeps the form's top bar in view while the iOS keyboard is open (VR-08,
 * decision 0010). With the keyboard open, iOS scrolls the visible area (the
 * visual viewport) inside the page, and a sticky or fixed bar stays at the top
 * of the page, above the visible area. The bar is moved down by the distance
 * between the two (visualViewport.offsetTop). Without the keyboard that
 * distance is 0 and the bar is left alone.
 */

/** The parts of window.visualViewport used here; a fake implements them in the tests. */
export interface ViewportLike {
  readonly offsetTop: number;
  addEventListener(type: 'resize' | 'scroll', listener: () => void): void;
  removeEventListener(type: 'resize' | 'scroll', listener: () => void): void;
}

export interface BarFollower {
  /** true while the form is on the screen. */
  setActive(active: boolean): void;
}

/** The shift that puts the bar at the top of the visible area. */
export function barShift(offsetTop: number): string {
  const top = Math.round(offsetTop);
  return top > 0 ? `translateY(${top}px)` : '';
}

export function createBarFollower(
  bar: { style: { transform: string } },
  viewport: ViewportLike | undefined,
  schedule: (callback: () => void) => void,
): BarFollower {
  let active = false;
  let pending = false;

  const apply = (): void => {
    pending = false;
    bar.style.transform = active && viewport ? barShift(viewport.offsetTop) : '';
  };
  /** Several events in one frame move the bar once. */
  const update = (): void => {
    if (pending) return;
    pending = true;
    schedule(apply);
  };

  return {
    setActive(next) {
      if (next === active) return;
      active = next;
      if (viewport) {
        if (active) {
          viewport.addEventListener('resize', update);
          viewport.addEventListener('scroll', update);
        } else {
          viewport.removeEventListener('resize', update);
          viewport.removeEventListener('scroll', update);
        }
      }
      apply();
    },
  };
}
