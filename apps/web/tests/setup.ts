import "@testing-library/jest-dom/vitest";

// jsdom thiếu các API mà cmdk/Radix cần
if (typeof window !== "undefined") {
  window.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  window.HTMLElement.prototype.scrollIntoView ??= function () {};
}
