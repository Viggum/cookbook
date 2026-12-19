/**
 * VR-07: the screen stays on while a recipe is open (Screen Wake Lock API).
 * The browser releases the lock whenever the app is hidden, so it is asked
 * again when the app comes back. Where the API is missing or refuses, the
 * screen simply locks as usual.
 */

/** The parts of navigator.wakeLock used here; a fake implements them in the tests. */
export interface WakeLockLike {
  request(type: 'screen'): Promise<{ readonly released: boolean; release(): Promise<void> }>;
}

export interface ScreenWakeLock {
  /** true while a recipe is on the screen. */
  setWanted(wanted: boolean): void;
  /** Call when the app becomes visible again. */
  resume(): void;
}

export function createScreenWakeLock(wakeLock: WakeLockLike | undefined, isVisible: () => boolean): ScreenWakeLock {
  let wanted = false;
  let held: Awaited<ReturnType<WakeLockLike['request']>> | null = null;
  let requesting = false;
  /** Asked again while a request was open (e.g. the app came back): try once more after it. */
  let again = false;

  const release = (): void => {
    const lock = held;
    held = null;
    lock?.release().catch(() => undefined);
  };

  const acquire = async (): Promise<void> => {
    if (requesting) {
      again = true;
      return;
    }
    if (!wakeLock || !wanted || !isVisible() || (held !== null && !held.released)) return;
    requesting = true;
    try {
      const lock = await wakeLock.request('screen');
      held = lock;
      if (!wanted) release(); // the recipe was closed while asking
    } catch {
      // Not allowed now (e.g. low power mode): the screen locks as usual.
    } finally {
      requesting = false;
    }
    if (again) {
      again = false;
      await acquire();
    }
  };

  return {
    setWanted(next) {
      wanted = next;
      if (next) void acquire();
      else release();
    },
    resume() {
      void acquire();
    },
  };
}
