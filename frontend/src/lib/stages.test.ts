import { describe, expect, it } from "vitest";
import {
  FUNNEL_STAGES,
  OPEN_STAGES,
  STAGE_DEFAULT_PROB,
  STAGE_META,
  STAGE_ORDER,
  isOpenStage,
} from "./stages";

describe("stage metadata", () => {
  it("defines fixed 6-stage order and 5-stage funnel excluding Lost", () => {
    expect(STAGE_ORDER).toEqual([
      "New",
      "Qualified",
      "Proposal",
      "Negotiation",
      "Won",
      "Lost",
    ]);
    expect(FUNNEL_STAGES).toEqual([
      "New",
      "Qualified",
      "Proposal",
      "Negotiation",
      "Won",
    ]);
    expect(OPEN_STAGES).toEqual([
      "New",
      "Qualified",
      "Proposal",
      "Negotiation",
    ]);
  });

  it("sets exact default probabilities", () => {
    expect(STAGE_DEFAULT_PROB).toEqual({
      New: 10,
      Qualified: 25,
      Proposal: 50,
      Negotiation: 75,
      Won: 100,
      Lost: 0,
    });
  });

  it("distinguishes open vs closed stages with accessible text colors", () => {
    expect(isOpenStage("New")).toBe(true);
    expect(isOpenStage("Won")).toBe(false);
    expect(isOpenStage("Lost")).toBe(false);
    for (const stage of STAGE_ORDER) {
      expect(STAGE_META[stage].textColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(STAGE_META[stage].color).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });
});
