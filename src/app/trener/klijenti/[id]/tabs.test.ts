import { describe, expect, it } from "vitest";
import { profileGroupFor, profileGroups } from "./tabs";

describe("client profile navigation", () => {
  it("keeps every existing tab URL in exactly one of four sections", () => {
    expect(profileGroups).toHaveLength(4);
    const tabs = profileGroups.flatMap(({ tabs }) => [...tabs]);
    expect(tabs.slice().sort()).toEqual([
      "checkins", "files", "initial", "measurements", "notes", "nutrition",
      "overview", "progress", "running", "strength",
    ]);
    for (const tab of tabs) {
      expect(profileGroupFor(tab)?.tabs).toContain(tab);
    }
    expect(profileGroupFor("unknown")).toBeUndefined();
  });
});
