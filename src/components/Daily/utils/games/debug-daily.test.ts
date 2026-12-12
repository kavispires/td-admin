import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it.each(['panico', 'epocas'] as const)(
  'adds %s defaults and persists debugger toggles and resets',
  async (game) => {
    let savedState = JSON.stringify({ organiku: true });
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(() => savedState),
      setItem: vi.fn((_key: string, value: string) => {
        savedState = value;
      }),
    });
    const { debugDailyStore, toggleDebugMode, resetAllDebugModes } = await import('./debug-daily');

    expect(debugDailyStore.state.organiku).toBe(true);
    expect(debugDailyStore.state[game]).toBe(false);

    toggleDebugMode(game);
    expect(debugDailyStore.state[game]).toBe(true);
    expect(JSON.parse(savedState)).toMatchObject({ organiku: true, [game]: true });

    resetAllDebugModes();
    expect(debugDailyStore.state[game]).toBe(false);
    expect(JSON.parse(savedState)).toMatchObject({ organiku: false, [game]: false });
  },
);
