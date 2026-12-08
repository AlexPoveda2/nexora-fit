import "@testing-library/jest-dom";

import { mockNavigation, mockRouter } from "./next-navigation";

// jsdom no trae ResizeObserver y Radix lo usa para medir controles (Checkbox). No hace falta que
// mida nada: en jsdom no hay layout.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

// next/navigation es lo único del framework que se simula (guía front §11.3).
jest.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
  usePathname: () => mockNavigation.pathname,
  useSearchParams: () => mockNavigation.searchParams,
  redirect: jest.fn(),
  notFound: jest.fn(),
}));

beforeEach(() => {
  Object.values(mockRouter).forEach((fn) => fn.mockReset());
  mockNavigation.pathname = "/";
  mockNavigation.searchParams = new URLSearchParams();
});
