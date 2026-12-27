/** Both the extension and the standalone agent use this guidance. */
export const interactionGuide =
  "Use one action at a time when the next step depends on the result. For nested menus use hover_element_by_uid on each parent, then click the leaf. Click and hover scroll into view. Use a UID or native CSS. For autocomplete, fill one field per turn and click the matching suggestion before moving on. For ranked items use the requested sort and filters. Count only results across pages, excluding navigation. Prefer visible labels and sort order over inspecting icon markup. Answer once supported by the visible data. Stop on access challenges and rate limits.";

type Args = Record<string, unknown>;

export function normalizeTabId(args: Args): Args {
  const id = args.tabId;
  return typeof id === "string" &&
    /^\d+$/.test(id) &&
    Number.isSafeInteger(Number(id))
    ? { ...args, tabId: Number(id) }
    : args;
}

const scriptHint =
  "Stop probing this page. Report verified facts now if sufficient. Otherwise act on a known UID or CSS selector, check the selected filters, or follow a relevant detail link. Describe any remaining uncertainty.";
const navigationHint =
  "Navigation alone does not verify the destination. Inspect the current page with search_elements or the page reader. Do not retry the same URL.";
const waitHint =
  "The page is unchanged. Stop waiting. Use an actionable control, narrow the query, or report what is blocking the task.";
const accessHint =
  "The page indicates an access challenge or rate limit. Do not wait, reload or retry it. Report the blocker and only facts already verified, or request human help if available.";

function observation(result: unknown): string {
  if (!result || typeof result !== "object") return String(result ?? "");
  const data = result as Args;
  const value =
    data.data ?? data.markdown ?? data.value ?? data.error ?? result;
  return typeof value === "string" ? value : JSON.stringify(value);
}

function stableView(text: string) {
  return text
    .replace(/\buid=[^\s]+/gi, "uid")
    .replace(/(提取时间\*\*:\s*)[\d: -]+/g, "$1");
}

function accessBlocked(text: string, title: unknown) {
  // Match browser error text and challenge titles, not articles about HTTP or CAPTCHA.
  return (
    (typeof title === "string" &&
      /^(Just a moment\.{3}|Attention Required! \| Cloudflare|Verify you are human)$/i.test(
        title.trim(),
      )) ||
    /(?:^|\n)[^\n]{0,45}(?:StaticText "HTTP ERROR 429"|RootWebArea "(?:Just a moment\.{3}|Attention Required! \| Cloudflare|Verify you are human)")/i.test(
      text,
    ) ||
    /^# (?:Just a moment\.{3}|Attention Required! \| Cloudflare|Verify you are human)\s*$/im.test(
      text.slice(0, 100),
    )
  );
}

/**
 * A short-lived circuit breaker for one agent run. Only repeated probes are
 * suppressed. Clicks and form submissions always remain available.
 */
export function createToolProgress() {
  let tab: string | undefined;
  let lastScript: string | undefined;
  let repetitions = 0;
  let scripts = 0;
  let lastDestination: string | undefined;
  let visits = 0;
  let lastView: string | undefined;
  let sameView = 0;
  let lastWait: string | undefined;
  let waits = 0;
  let blocked = false;
  let blockedUrl: string | undefined;
  let lastRead: string | undefined;
  let refused: string | undefined;

  function paused(name: string) {
    if (name === "evaluate_script") return repetitions >= 3 || scripts >= 8;
    return name === refused || (name === "wait_for" && blocked);
  }

  function reset() {
    scripts = repetitions = visits = sameView = waits = 0;
    lastView = lastScript = lastDestination = lastWait = undefined;
    blocked = false;
    blockedUrl = lastRead = refused = undefined;
  }

  function destination(args: Args) {
    return args.action === "go" && typeof args.url === "string"
      ? args.url
      : args.action === "reload"
        ? "reload"
        : undefined;
  }

  function waitCondition(args: Args) {
    return JSON.stringify([args.text, args.textGone, args.selector]);
  }

  function readKey(name: string, args: Args) {
    return JSON.stringify([
      name,
      Object.entries(args).sort(([a], [b]) => a.localeCompare(b)),
    ]);
  }

  function check(name: string, args: Args) {
    if (tab !== String(args.tabId)) return;
    const sameDestination =
      name === "navigate" &&
      !!lastDestination &&
      destination(args) === lastDestination;
    if (
      blocked &&
      (name === "wait_for" ||
        sameDestination ||
        (blockedUrl &&
          name === "navigate" &&
          destination(args) === blockedUrl) ||
        (name === "navigate" && args.action === "reload"))
    ) {
      refused = name;
      return accessHint;
    }
    if (name === "evaluate_script" && paused(name)) return scriptHint;
    if (sameDestination && visits >= 2) {
      refused = name;
      return navigationHint;
    }
    if (
      (name === "wait_for" && lastWait === waitCondition(args) && waits >= 2) ||
      (sameView >= 3 && lastRead === readKey(name, args))
    ) {
      refused = name;
      return waitHint;
    }
  }

  function observe(
    name: string,
    args: Args,
    result: unknown,
  ): string | undefined {
    refused = undefined;
    if (name === "get_tabs" || name === "get_all_tabs") return;
    const data =
      result && typeof result === "object" ? (result as Args) : undefined;
    const target = String(args.tabId);
    if (tab !== target) reset();
    tab = target;
    if (name === "wait_for") {
      if (
        data?.success === true &&
        (args.text || args.textGone || args.selector)
      ) {
        lastWait = lastView = lastRead = undefined;
        waits = sameView = 0;
        return;
      }
      const condition = waitCondition(args);
      waits = lastWait === condition ? waits + 1 : 1;
      lastWait = condition;
      if (waits >= 2 || sameView >= 2) return waitHint;
      return;
    }
    if (name === "evaluate_script") {
      const key = JSON.stringify([args.expression, observation(result)]);
      repetitions = key === lastScript ? repetitions + 1 : 1;
      lastScript = key;
      scripts++;
      if (repetitions >= 2 || scripts === 4 || scripts >= 8) return scriptHint;
      return;
    }

    const url = name === "navigate" && destination(args);
    if (url) {
      const count = lastDestination === url ? visits + 1 : 1;
      reset();
      visits = count;
      lastDestination = url;
      if (visits >= 2) return navigationHint;
      return;
    }

    if (
      name === "search_elements" ||
      (name === "read_page" && args.mode === "content") ||
      (name === "extract_page_data" &&
        args.includeTabs === false &&
        !args.targetTab)
    ) {
      const text = observation(result);
      const view = stableView(text);
      const key = readKey(name, args);
      if (lastView !== view || lastRead !== key) {
        scripts = repetitions = 0;
        lastScript = undefined;
        lastRead = key;
        sameView = waits = 0;
        lastView = view;
      }
      sameView++;
      blocked = accessBlocked(text, data?.title);
      blockedUrl =
        blocked && typeof data?.url === "string" ? data.url : undefined;
      if (blocked) return accessHint;
      if (sameView >= 2) return waitHint;
      if (text.includes("is showing error page"))
        return "The browser displayed an error page. Do not keep loading this URL. Use a verified link or report the limitation.";
      if (name === "search_elements" && /uid=\S+ menuitem /i.test(text))
        return "For a menu path, use hover_element_by_uid on the parent menuitem first. Clicking the parent may select the wrong item. Wait for the child to appear before clicking its UID.";
      if (text.startsWith("No matches found"))
        return "Inspect the preview. Try a broader search with '*' or a control role before scripting. Match visible controls, not hidden menu items.";
      return;
    }
    reset();
    if (
      (name === "fill" || name === "fill_element_by_uid") &&
      typeof data?.popupHint === "string" &&
      data.popupHint.includes("Autocomplete/Listbox visible")
    )
      return "Click the matching suggestion now to commit this field. If another field was filled at the same time, revisit it and select its suggestion too.";
  }

  return {
    check,
    paused,
    observe,
    get accessBlocked() {
      return blocked;
    },
  };
}
