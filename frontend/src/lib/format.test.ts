import { describe, expect, it } from "vitest";
import {
  expectedRevenue,
  formatCompactUSD,
  formatUSD,
  getLocalToday,
  isDealLate,
  normalizeWebsiteUrl,
} from "./format";

describe("format helpers", () => {
  it("formats whole US dollars", () => {
    expect(formatUSD(0)).toBe("$0");
    expect(formatUSD(12500)).toBe("$12,500");
    expect(formatUSD(12500.6)).toBe("$12,501");
  });

  it("formats compact USD for chart axes", () => {
    expect(formatCompactUSD(0)).toBe("$0");
    expect(formatCompactUSD(15000)).toBe("$15k");
    expect(formatCompactUSD(12500)).toBe("$12.5k");
    expect(formatCompactUSD(800)).toBe("$800");
  });

  it("computes expected revenue only for open stages", () => {
    expect(expectedRevenue("New", 10000, 10)).toBe(1000);
    expect(expectedRevenue("Proposal", 1001, 25)).toBe(250);
    expect(expectedRevenue("Won", 50000, 100)).toBeNull();
    expect(expectedRevenue("Lost", 50000, 0)).toBeNull();
  });

  it("evaluates strict late deal boundary", () => {
    const today = "2026-06-15";
    expect(isDealLate("New", "2026-06-14", today)).toBe(true);
    expect(isDealLate("Negotiation", "2026-06-15", today)).toBe(false);
    expect(isDealLate("Proposal", "2026-06-16", today)).toBe(false);
    expect(isDealLate("Qualified", null, today)).toBe(false);
    expect(isDealLate("Won", "2026-01-01", today)).toBe(false);
    expect(isDealLate("Lost", "2026-01-01", today)).toBe(false);
  });

  it("normalizes safe website URLs and rejects unsafe schemes", () => {
    expect(normalizeWebsiteUrl("acme.com")).toBe("https://acme.com");
    expect(normalizeWebsiteUrl("http://acme.org")).toBe("http://acme.org");
    expect(normalizeWebsiteUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeWebsiteUrl("data:text/html,hi")).toBeNull();
    expect(normalizeWebsiteUrl("   ")).toBeNull();
  });

  it("returns local YYYY-MM-DD date", () => {
    const d = new Date(2026, 0, 5, 23, 59, 0);
    expect(getLocalToday(d)).toBe("2026-01-05");
  });
});
