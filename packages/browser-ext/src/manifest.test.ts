import { expect, it } from "vitest";
import manifest from "../manifest.json" with { type: "json" };

it("limits install permissions to the features in the shipped extension", () => {
  // Review any new capability against the store disclosures and privacy policy.
  expect([...manifest.permissions].sort()).toEqual([
    "alarms",
    "bookmarks",
    "cookies",
    "debugger",
    "downloads",
    "scripting",
    "sidePanel",
    "storage",
    "tabs",
    "webNavigation",
  ]);
  expect(manifest.host_permissions).toEqual(["<all_urls>"]);
  expect(manifest).not.toHaveProperty("optional_permissions");
  expect(manifest).not.toHaveProperty("optional_host_permissions");
  expect(manifest.commands["open-aipex"]).toBeDefined();
});
