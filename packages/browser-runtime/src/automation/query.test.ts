import { expect, it } from "vitest";
import { searchSnapshotText } from "./query";

const source = [
  "  generic",
  '  uid=a2 StaticText "Available"',
  '  *uid=z3 link "Help"',
  '  uid=a4 button "Back"',
  '  uid=z5 option "Home" <a>',
  "  →group",
].join("\n");
it("matches the anchor shorthand by link role or anchor tag, not stray letters in a UID or name", () => {
  expect(searchSnapshotText(source, "a*").matchedLines).toEqual([2, 4]);
  expect(searchSnapshotText(source, "{a,button}*").matchedLines).toEqual([
    2, 3, 4,
  ]);
  expect(searchSnapshotText(source, "{a,link}*Help*").matchedLines).toEqual([
    2,
  ]);
});
it("drops structural lines in broad scans and supports case-sensitive, single-character globs", () => {
  expect(searchSnapshotText(source, "*").contextLines).toEqual([1, 2, 3, 4]);
  expect(searchSnapshotText(source, "H?lp").matchedLines).toEqual([2]);
  expect(
    searchSnapshotText(source, "h?lp", { caseSensitive: true }).matchedLines,
  ).toEqual([]);
});
