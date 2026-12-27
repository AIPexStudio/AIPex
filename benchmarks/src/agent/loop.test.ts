import { expect, it } from "vitest";
import { aipexHint } from "./loop.js";

it.each([
  true,
  false,
])("only recommends advertised page tools (lean=%s)", (lean) => {
  const hint = aipexHint(
    ["get_tabs", "fill", lean ? "read_page" : "extract_page_data"].map(
      (name) => ({ name }),
    ),
  );
  expect(hint).toContain(
    lean ? "read_page(tabId, mode=content)" : "includeTabs=false",
  );
  expect(hint).not.toContain(lean ? "extract_page_data" : "read_page");
  expect(hint).not.toContain("get_all_tabs");
  expect(hint).not.toContain("fill_element_by_uid");
  expect(hint).not.toContain(",a,");
});
