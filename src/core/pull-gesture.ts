/**
 * Pull down to refresh (VR-04) as a pure state machine, so the gesture can be
 * tested without touch events. The direction is decided once, from the first
 * DECIDE_DISTANCE px of movement: a swipe that is mostly sideways (e.g. the
 * category row or Koti's favourites) or upwards never refreshes, however far
 * the finger then drifts down (iPhone test after V9).
 */

/** px pulled down before releasing refreshes. iOS standalone apps have no pull-to-refresh of their own. */
export const PULL_DISTANCE = 70;
/** px of movement after which the direction of the touch is decided. */
export const DECIDE_DISTANCE = 10;

export interface PullGesture {
  /** A touch began at the top of a view that refreshes. */
  start(x: number, y: number): void;
  /**
   * The finger moved; `atTop`: the page is still scrolled to its top.
   * Returns how far it is pulled down, or null when this touch is not a pull (nothing to show).
   */
  move(x: number, y: number, atTop: boolean): number | null;
  /** The touch ended: true when it should refresh. Ready for the next touch. */
  end(): boolean;
  /** The touch was cancelled. */
  cancel(): void;
}

export function createPullGesture(): PullGesture {
  type State = { kind: 'idle' } | { kind: 'undecided' | 'pulling'; x: number; y: number; distance: number };
  let state: State = { kind: 'idle' };
  return {
    start(x, y) {
      state = { kind: 'undecided', x, y, distance: 0 };
    },
    move(x, y, atTop) {
      if (state.kind === 'idle') return null;
      const dx = x - state.x;
      const dy = y - state.y;
      if (!atTop) {
        state = { kind: 'idle' }; // the page scrolls: not a pull any more
        return null;
      }
      if (state.kind === 'undecided') {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < DECIDE_DISTANCE) return null;
        if (dy <= Math.abs(dx)) {
          state = { kind: 'idle' }; // sideways or upwards
          return null;
        }
        state = { ...state, kind: 'pulling' };
      }
      state.distance = Math.max(0, dy);
      return state.distance;
    },
    end() {
      const refresh = state.kind === 'pulling' && state.distance >= PULL_DISTANCE;
      state = { kind: 'idle' };
      return refresh;
    },
    cancel() {
      state = { kind: 'idle' };
    },
  };
}
