import "@testing-library/jest-dom/vitest";
import React from "react";
import { vi } from "vitest";

// Mock Recharts ResponsiveContainer in jsdom to avoid zero-size warnings.
vi.mock("recharts", async () => {
  const actual = await vi.importActual<typeof import("recharts")>("recharts");
  return {
    ...actual,
    ResponsiveContainer: ({
      children,
    }: {
      children: React.ReactElement<Record<string, unknown>>;
    }) => React.cloneElement(children, { width: 640, height: 220 }),
  };
});

// Provide ResizeObserver stub for jsdom.
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
