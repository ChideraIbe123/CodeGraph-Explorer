export interface SelectOption<T> {
  label: string;
  value: T;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function lerp(start: number, end: number, amount: number): number {
  return start + (end - start) * amount;
}

export function mapRange(
  value: number,
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number,
): number {
  if (inMax === inMin) {
    return outMin;
  }

  const progress = (value - inMin) / (inMax - inMin);
  return lerp(outMin, outMax, progress);
}

export function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function sleep(durationMs: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, durationMs);
  });
}

export function debounce<TArgs extends unknown[]>(
  callback: (...args: TArgs) => void,
  waitMs: number,
): (...args: TArgs) => void {
  let timeoutId = 0;

  return (...args: TArgs) => {
    window.clearTimeout(timeoutId);
    timeoutId = window.setTimeout(() => callback(...args), waitMs);
  };
}

export function throttle<TArgs extends unknown[]>(
  callback: (...args: TArgs) => void,
  waitMs: number,
): (...args: TArgs) => void {
  let lastRun = 0;
  let trailingTimeoutId = 0;

  return (...args: TArgs) => {
    const now = Date.now();
    const remaining = waitMs - (now - lastRun);

    if (remaining <= 0) {
      lastRun = now;
      callback(...args);
      return;
    }

    window.clearTimeout(trailingTimeoutId);
    trailingTimeoutId = window.setTimeout(() => {
      lastRun = Date.now();
      callback(...args);
    }, remaining);
  };
}

export function createElement<K extends keyof HTMLElementTagNameMap>(
  tagName: K,
  className?: string,
  textContent?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tagName);

  if (className) {
    element.className = className;
  }

  if (textContent) {
    element.textContent = textContent;
  }

  return element;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDuration(durationMs: number): string {
  if (durationMs < 1000) {
    return `${Math.round(durationMs)}ms`;
  }

  return `${(durationMs / 1000).toFixed(1)}s`;
}

export function pathBasename(filePath: string): string {
  const segments = filePath.split('/');
  return segments[segments.length - 1] ?? filePath;
}

export function pathDirectory(filePath: string): string {
  const segments = filePath.split('/');
  segments.pop();
  return segments.join('/');
}

export function fuzzyScore(query: string, candidate: string): number {
  const normalizedQuery = query.trim().toLowerCase();
  const normalizedCandidate = candidate.toLowerCase();

  if (!normalizedQuery) {
    return 0;
  }

  if (normalizedCandidate.includes(normalizedQuery)) {
    return normalizedQuery.length / normalizedCandidate.length + 2;
  }

  let queryIndex = 0;
  let score = 0;

  for (let candidateIndex = 0; candidateIndex < normalizedCandidate.length; candidateIndex += 1) {
    if (normalizedCandidate[candidateIndex] === normalizedQuery[queryIndex]) {
      queryIndex += 1;
      score += 1;
    }

    if (queryIndex >= normalizedQuery.length) {
      return score / normalizedCandidate.length;
    }
  }

  return 0;
}

export function chunkArray<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }

  return chunks;
}

export function rgbTupleFromHex(hex: string): [number, number, number] {
  const normalized = hex.replace('#', '');
  const expanded = normalized.length === 3
    ? normalized
        .split('')
        .map((character) => `${character}${character}`)
        .join('')
    : normalized;

  const parsed = Number.parseInt(expanded, 16);
  const red = (parsed >> 16) & 255;
  const green = (parsed >> 8) & 255;
  const blue = parsed & 255;

  return [red / 255, green / 255, blue / 255];
}

export function sanitizeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export function highlightCode(source: string): string {
  const escaped = sanitizeHtml(source);

  return escaped
    .replace(
      /\b(import|from|export|return|const|let|var|function|class|extends|implements|async|await|if|else|for|while|switch|case|new|try|catch|throw)\b/g,
      '<span class="text-sky-300">$1</span>',
    )
    .replace(/\b(true|false|null|undefined)\b/g, '<span class="text-violet-300">$1</span>')
    .replace(/("[^"]*"|'[^']*'|`[^`]*`)/g, '<span class="text-emerald-300">$1</span>');
}

export function requestIdle(callback: () => void): number {
  const idleWindow = window as Window &
    typeof globalThis & {
      cancelIdleCallback?: (id: number) => void;
      requestIdleCallback?: (callback: () => void) => number;
    };

  if (typeof idleWindow.requestIdleCallback === 'function') {
    return idleWindow.requestIdleCallback(callback);
  }

  return window.setTimeout(callback, 16);
}

export function cancelIdle(id: number): void {
  const idleWindow = window as Window &
    typeof globalThis & {
      cancelIdleCallback?: (id: number) => void;
    };

  if (typeof idleWindow.cancelIdleCallback === 'function') {
    idleWindow.cancelIdleCallback(id);
    return;
  }

  window.clearTimeout(id);
}

export function createDeferred<T>(): {
  promise: Promise<T>;
  reject: (reason?: unknown) => void;
  resolve: (value: T | PromiseLike<T>) => void;
} {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;

  const promise = new Promise<T>((innerResolve, innerReject) => {
    resolve = innerResolve;
    reject = innerReject;
  });

  return { promise, resolve, reject };
}
