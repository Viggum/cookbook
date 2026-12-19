import { describe, expect, it } from 'vitest';
import { barShift, createBarFollower, type ViewportLike } from './bar-follow.ts';

class FakeViewport implements ViewportLike {
  offsetTop = 0;
  private readonly listeners = new Map<string, Set<() => void>>();
  addEventListener(type: string, listener: () => void): void {
    const set = this.listeners.get(type) ?? new Set();
    set.add(listener);
    this.listeners.set(type, set);
  }
  removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }
  fire(type: 'resize' | 'scroll'): void {
    for (const listener of this.listeners.get(type) ?? []) listener();
  }
  count(): number {
    return [...this.listeners.values()].reduce((sum, set) => sum + set.size, 0);
  }
}

function setup() {
  const bar = { style: { transform: '' } };
  const viewport = new FakeViewport();
  const frames: (() => void)[] = [];
  const follower = createBarFollower(bar, viewport, (callback) => frames.push(callback));
  const runFrames = (): void => {
    for (const frame of frames.splice(0)) frame();
  };
  return { bar, viewport, frames, follower, runFrames };
}

describe('barShift', () => {
  it('moves the bar down by the offset of the visible area', () => {
    expect(barShift(312.4)).toBe('translateY(312px)');
  });

  it('leaves the bar alone without an offset', () => {
    expect(barShift(0)).toBe('');
    expect(barShift(0.3)).toBe('');
    expect(barShift(-5)).toBe('');
  });
});

describe('createBarFollower', () => {
  it('follows the visible area when it scrolls or resizes (keyboard open)', () => {
    const { bar, viewport, follower, runFrames } = setup();
    follower.setActive(true);
    viewport.offsetTop = 300;
    viewport.fire('scroll');
    runFrames();
    expect(bar.style.transform).toBe('translateY(300px)');
    viewport.offsetTop = 0;
    viewport.fire('resize'); // keyboard closed
    runFrames();
    expect(bar.style.transform).toBe('');
  });

  it('moves the bar once a frame however many events arrive', () => {
    const { viewport, frames, follower } = setup();
    follower.setActive(true);
    viewport.fire('scroll');
    viewport.fire('scroll');
    viewport.fire('resize');
    expect(frames).toHaveLength(1);
  });

  it('places the bar at once when the form opens with the visible area already moved', () => {
    const { bar, viewport, follower } = setup();
    viewport.offsetTop = 120;
    follower.setActive(true);
    expect(bar.style.transform).toBe('translateY(120px)');
  });

  it('stops following and resets the bar when the form closes', () => {
    const { bar, viewport, follower, runFrames } = setup();
    follower.setActive(true);
    viewport.offsetTop = 200;
    viewport.fire('scroll');
    runFrames();
    follower.setActive(false);
    expect(bar.style.transform).toBe('');
    expect(viewport.count()).toBe(0);
    viewport.fire('scroll');
    runFrames();
    expect(bar.style.transform).toBe('');
  });

  it('does nothing while the form is not open', () => {
    const { bar, viewport, frames } = setup();
    viewport.offsetTop = 200;
    viewport.fire('scroll');
    expect(frames).toHaveLength(0);
    expect(bar.style.transform).toBe('');
  });

  it('does nothing where visualViewport is missing', () => {
    const bar = { style: { transform: '' } };
    const follower = createBarFollower(bar, undefined, () => undefined);
    follower.setActive(true);
    expect(bar.style.transform).toBe('');
  });
});
