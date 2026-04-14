export interface AnimationLoopController {
  dispose: () => void;
  subscribe: (callback: (timeMs: number) => void) => () => void;
}

export function createAnimationLoop(): AnimationLoopController {
  const listeners = new Set<(timeMs: number) => void>();
  let rafId = 0;

  const tick = (timeMs: number): void => {
    listeners.forEach((listener) => listener(timeMs));
    rafId = window.requestAnimationFrame(tick);
  };

  rafId = window.requestAnimationFrame(tick);

  return {
    subscribe(callback): () => void {
      listeners.add(callback);

      return (): void => {
        listeners.delete(callback);
      };
    },
    dispose(): void {
      window.cancelAnimationFrame(rafId);
      listeners.clear();
    },
  };
}
