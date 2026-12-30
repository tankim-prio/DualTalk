import { act } from 'react';
import { createRoot } from 'test-renderer';

/** Runs a hook as the app does. `now()` is what it returned last. */
export async function renderHook<T>(hook: () => T) {
  let latest: T;
  function Probe() {
    latest = hook();
    return null;
  }
  const root = createRoot();
  await act(async () => root.render(<Probe />));
  return {
    now: () => latest,
    do: (work: (value: T) => unknown) => act(async () => void (await work(latest))),
    unmount: () => act(async () => root.unmount()),
  };
}

export const settle = () => act(async () => new Promise<void>((resolve) => setTimeout(resolve, 0)));
