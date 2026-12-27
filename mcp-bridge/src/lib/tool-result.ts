export function toolTimeoutMs(name: string) {
  return name === "extract_page_data" ? 180_000 : 60_000;
}

interface SnapshotSection {
  error?: string;
  tables?: unknown[];
  fields?: unknown[];
  subSections?: SnapshotSection[];
}

function completeSection(section: SnapshotSection): boolean {
  return (
    !section?.error &&
    Array.isArray(section?.tables) &&
    Array.isArray(section?.fields) &&
    (section.subSections === undefined ||
      (Array.isArray(section.subSections) &&
        section.subSections.length > 0 &&
        section.subSections.every(completeSection)))
  );
}

export function toolFailure(
  name: string,
  result:
    | { isError?: boolean; content?: Array<{ type: string; text?: string }> }
    | undefined,
  args: Record<string, unknown>,
): string | undefined {
  const text = result?.content?.find((block) => block.type === "text")?.text;
  if (
    name !== "extract_page_data" &&
    !(name === "read_page" && args.mode === "content")
  )
    return result?.isError ? text || "Tool execution failed" : undefined;
  if (result?.content && (result.content.length !== 1 || !text))
    return "Expected one snapshot response";
  let data: SnapshotSection & {
    success?: boolean;
    restored?: boolean;
    mode?: string;
    format?: string;
    markdown?: string;
    sections?: SnapshotSection[];
    tabs?: unknown[];
  };
  try {
    data = text ? JSON.parse(text) : ((result as typeof data) ?? {});
  } catch {
    return result?.isError ? text : "Invalid extraction response";
  }
  if (result?.isError) return data?.error || "Tool execution failed";
  if (data?.success !== true || data.restored === false || data.error)
    return data?.error || "Page extraction failed";
  if (name === "read_page" && data.mode !== "single")
    return "Expected a single view";
  if (data.mode !== "single" && data.mode !== "multi-tab")
    return "Invalid extraction mode";
  if (args.format !== "json") {
    if (
      data.format !== "markdown" ||
      typeof data.markdown !== "string" ||
      !data.markdown.trim()
    )
      return "Missing Markdown snapshot";
  } else {
    if (data.format !== "json") return "Expected JSON snapshot";
    const sections = data.mode === "multi-tab" ? data.sections : [data];
    if (
      !Array.isArray(sections) ||
      !sections.length ||
      (data.mode === "multi-tab" && sections.length !== data.tabs?.length) ||
      !sections.every(completeSection)
    )
      return "Incomplete snapshot";
  }
}
