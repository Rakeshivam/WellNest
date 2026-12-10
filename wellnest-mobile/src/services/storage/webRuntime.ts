export interface BrowserStorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

/**
 * Checks safely across React Native, Hermes, Node Vitest, and browser runtimes
 * whether the app is executing inside a Web DOM environment.
 */
export function isWebBrowserRuntime(): boolean {
  return (
    typeof Reflect.get(globalThis, 'window') !== 'undefined' &&
    typeof Reflect.get(globalThis, 'document') !== 'undefined'
  );
}

/**
 * Returns `window.sessionStorage` when executing on Web, or `null` on native/Node.
 */
export function getBrowserSessionStorage(): BrowserStorageLike | null {
  if (!isWebBrowserRuntime()) return null;
  const storage = Reflect.get(globalThis, 'sessionStorage');
  return typeof storage === 'object' && storage !== null ? (storage as BrowserStorageLike) : null;
}
