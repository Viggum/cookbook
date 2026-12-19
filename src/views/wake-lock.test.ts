import { describe, expect, it } from 'vitest';
import { createScreenWakeLock, type WakeLockLike } from './wake-lock.ts';

/** navigator.wakeLock in memory; `answer` lets a test hold a request open. */
function fakeWakeLock() {
  const log: string[] = [];
  let held = 0;
  let pending: (() => void) | null = null;
  let refuse = false;
  let hold = false;
  const api: WakeLockLike = {
    request: () => {
      log.push('request');
      if (refuse) return Promise.reject(new DOMException('Not allowed', 'NotAllowedError'));
      const lock = {
        released: false,
        release: async () => {
          if (!lock.released) {
            lock.released = true;
            held -= 1;
            log.push('release');
          }
        },
      };
      held += 1;
      if (!hold) return Promise.resolve(lock);
      return new Promise((resolve) => (pending = () => resolve(lock)));
    },
  };
  return {
    api,
    log,
    held: () => held,
    refuse: (value: boolean) => (refuse = value),
    hold: (value: boolean) => (hold = value),
    answer: () => pending?.(),
  };
}

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe('screen wake lock (VR-07)', () => {
  it('holds the lock while a recipe is open and releases it after', async () => {
    const fake = fakeWakeLock();
    const lock = createScreenWakeLock(fake.api, () => true);
    lock.setWanted(true);
    await tick();
    expect(fake.held()).toBe(1);
    lock.setWanted(true);
    await tick();
    expect(fake.log).toEqual(['request']);
    lock.setWanted(false);
    await tick();
    expect(fake.held()).toBe(0);
  });

  it('asks again when the app comes back after the browser released the lock, not while it still holds one', async () => {
    const locks: { released: boolean; release(): Promise<void> }[] = [];
    const api: WakeLockLike = {
      request: async () => {
        const lock = { released: false, release: async () => void (lock.released = true) };
        locks.push(lock);
        return lock;
      },
    };
    let visible = true;
    const lock = createScreenWakeLock(api, () => visible);
    lock.setWanted(true);
    await tick();
    lock.resume();
    await tick();
    expect(locks).toHaveLength(1); // still held

    visible = false;
    locks[0]!.released = true; // the browser releases it when the app is hidden
    lock.resume();
    await tick();
    expect(locks).toHaveLength(1); // not while hidden

    visible = true;
    lock.resume();
    await tick();
    expect(locks).toHaveLength(2);
  });

  it('releases a lock that arrives after the recipe was closed', async () => {
    const fake = fakeWakeLock();
    fake.hold(true);
    const lock = createScreenWakeLock(fake.api, () => true);
    lock.setWanted(true);
    lock.setWanted(false);
    fake.answer();
    await tick();
    expect(fake.held()).toBe(0);
  });

  it('does not ask while the app is hidden, without the API, or after a refusal', async () => {
    const fake = fakeWakeLock();
    createScreenWakeLock(fake.api, () => false).setWanted(true);
    await tick();
    expect(fake.log).toEqual([]);
    expect(() => createScreenWakeLock(undefined, () => true).setWanted(true)).not.toThrow();
    fake.refuse(true);
    const lock = createScreenWakeLock(fake.api, () => true);
    lock.setWanted(true);
    await tick();
    expect(fake.held()).toBe(0);
    fake.refuse(false);
    lock.resume();
    await tick();
    expect(fake.held()).toBe(1);
  });
});

describe('screen wake lock: refusal while coming back (VR-07)', () => {
  it('asks once more when the app came back during a request that was then refused', async () => {
    const answers: ((ok: boolean) => void)[] = [];
    let granted = 0;
    const api: WakeLockLike = {
      request: () =>
        new Promise((resolve, reject) =>
          answers.push((ok) => {
            if (!ok) return reject(new DOMException('Not allowed', 'NotAllowedError'));
            granted += 1;
            resolve({ released: false, release: async () => undefined });
          }),
        ),
    };
    const lock = createScreenWakeLock(api, () => true);
    lock.setWanted(true);
    lock.resume(); // the app came back while asking
    answers[0]!(false);
    await tick();
    expect(answers).toHaveLength(2);
    answers[1]!(true);
    await tick();
    expect(granted).toBe(1);
  });
});
