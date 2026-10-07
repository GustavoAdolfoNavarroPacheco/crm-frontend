import "@testing-library/jest-dom";

// Las pruebas que corren en entorno "node" (p. ej. reglasConsistencia.test.ts) no tienen window.
if (typeof window !== "undefined") Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});

// jsdom no implementa estas APIs, que Radix (Select, Dialog) usa al abrir menús.
if (typeof window !== "undefined") {
  const proto = window.HTMLElement.prototype as unknown as Record<string, unknown>;
  proto.hasPointerCapture ??= () => false;
  proto.setPointerCapture ??= () => {};
  proto.releasePointerCapture ??= () => {};
  proto.scrollIntoView ??= () => {};
  proto.scrollTo ??= () => {};
  window.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
}
