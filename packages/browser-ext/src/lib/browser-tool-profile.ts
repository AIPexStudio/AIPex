import {
  type FunctionTool,
  STORAGE_KEYS,
  safeJsonParse,
  validateAutomationMode,
} from "@aipexstudio/aipex-core";
import {
  allBrowserTools,
  ChromeStorageAdapter,
  compactBrowserTools,
  createToolProgress,
  getActiveTab,
  interventionManager,
  leanBrowserTools,
  normalizeTabId,
  skillManager,
  skillStorage,
} from "@aipexstudio/browser-runtime";

export const toolProfiles = ["lean", "compact", "full"] as const;
export type ToolProfile = (typeof toolProfiles)[number];

export function toolProfile(value: unknown): ToolProfile {
  return value === "full" || value === "compact" ? value : "lean";
}

const storage = new ChromeStorageAdapter<string>();

async function inFocus() {
  return (
    validateAutomationMode(await storage.load(STORAGE_KEYS.AUTOMATION_MODE)) ===
    "focus"
  );
}

async function wantsSkills(message: string) {
  if (/\bskills?\b|execute_skill_script|技能/i.test(message)) return true;
  // Match installed skills by name without copying skill text into every prompt.
  const input = message.toLowerCase();
  const skills = await skillStorage.listSkills().catch(() => []);
  return skills.some(
    ({ enabled, name }) =>
      enabled && name && input.includes(name.toLowerCase()),
  );
}

const requestsHelp =
  /\b(intervention|captcha|take over|human help|let me (choose|select|log in))\b|人工|接管|验证码|让我选|我来登录/i;
const pageChange = new Set([
  "navigate",
  "switch_to_tab",
  "close_tab",
  "click",
  "fill",
  "drag_and_drop",
  "press_key",
  "hover_element_by_uid",
  "upload_file_to_input",
  "scroll_to_element",
  "evaluate_script",
  "extract_page_data",
  "computer",
]);

/** One closure per user turn. The SDK checks isEnabled before each model request. */
export async function resolveBrowserTools(
  message: string,
): Promise<FunctionTool[]> {
  const profile = toolProfile(await storage.load(STORAGE_KEYS.TOOL_PROFILE));
  const full = profile === "full";
  const tools = profile === "lean" ? leanBrowserTools : compactBrowserTools;
  const requested = new Set(["computer", "intervention"]);
  if (/\bungroup\b|ungroup_tabs|取消分组|解除分组|解散.*组/i.test(message))
    requested.add("ungroup_tabs");
  if (/\bhighlight\b|高亮|标记|标注/i.test(message)) requested.add("highlight");
  if (
    /\bdownload\b|下载/i.test(message) ||
    (/\b(save|export)\b|保存|导出/i.test(message) &&
      /\b(images?|photos?|pictures?|screenshots?)\b|图|照片/i.test(message))
  )
    requested.add("download");
  if (!full && (await wantsSkills(message))) {
    requested.add("skill");
    requested.add("execute_skill_script");
  }
  const selected = full
    ? allBrowserTools
    : [...tools, ...allBrowserTools.filter(({ name }) => requested.has(name))];
  let screenshotTab: { id: number; url: string } | undefined;
  const loadedSkills = new Map<string, string[]>();
  let blocked = requestsHelp.test(message);
  const progress = createToolProgress();
  // The SDK can dispatch multiple calls from one model response concurrently.
  const pending = new Set<string>();

  async function enabled(name: string) {
    switch (name) {
      case "screenshot":
      case "computer": {
        if (!(await inFocus())) {
          screenshotTab = undefined;
          return false;
        }
        if (full || name === "screenshot") return true;
        if (!screenshotTab) return false;
        const tab = await getActiveTab().catch(() => undefined);
        if (
          !tab ||
          tab.pendingUrl ||
          tab.status === "loading" ||
          tab.id !== screenshotTab?.id ||
          tab.url !== screenshotTab?.url
        ) {
          screenshotTab = undefined;
          return false;
        }
        return true;
      }
      case "execute_skill_script":
        return full || loadedSkills.size > 0;
      case "intervention":
        return (
          interventionManager.getConversationMode() !== "disabled" &&
          (full ||
            blocked ||
            Boolean(interventionManager.getCurrentIntervention()))
        );
      default:
        return true;
    }
  }

  return selected.map((tool) => {
    const { name } = tool;
    return {
      ...tool,
      async isEnabled(...args) {
        return (
          !progress.paused(name) &&
          (await enabled(name)) &&
          tool.isEnabled(...args)
        );
      },
      async invoke(context, input, details) {
        // Recheck at dispatch: the mode can change while the model is streaming.
        if (!(await enabled(name))) {
          return {
            success: false,
            error: `${name} is unavailable in the current mode or state.`,
          };
        }
        const parsed = safeJsonParse<Record<string, unknown>>(input);
        let params = parsed ? normalizeTabId(parsed) : undefined;
        if (
          params &&
          params.tabId === undefined &&
          (name === "wait_for" ||
            (name === "read_page" && params.mode === "content"))
        ) {
          const active = await getActiveTab().catch(() => undefined);
          if (active?.id != null) params = { ...params, tabId: active.id };
        }
        const reason = progress.check(name, params ?? {});
        if (reason) return { success: false, error: reason };
        let command = params === parsed ? input : JSON.stringify(params);
        if (!full && name === "computer") {
          if (
            !screenshotTab ||
            (params?.tabId != null && params.tabId !== screenshotTab.id)
          ) {
            screenshotTab = undefined;
            return {
              success: false,
              error: "Capture a fresh screenshot of the active tab.",
            };
          }
          command = JSON.stringify({ ...params, tabId: screenshotTab.id });
        }
        if (!full && name === "execute_skill_script") {
          const scripts = loadedSkills.get(String(params?.skillName));
          const path = String(params?.scriptPath);
          if (
            !scripts?.includes(
              path.startsWith("scripts/") ? path : `scripts/${path}`,
            )
          ) {
            return {
              success: false,
              error: "Load the skill and select a script it provides.",
            };
          }
        }
        if (pageChange.has(name) || name === "screenshot")
          screenshotTab = undefined;

        const key =
          params &&
          (name === "wait_for" ||
            name === "search_elements" ||
            name === "read_page" ||
            (name === "navigate" &&
              (params.action === "go" || params.action === "reload")))
            ? JSON.stringify([
                name,
                Object.entries(params).sort(([a], [b]) => a.localeCompare(b)),
              ])
            : undefined;
        if (key && pending.has(key))
          return {
            success: false,
            error: "An identical request is in progress. Use its result.",
          };
        if (key) pending.add(key);
        let result: unknown;
        try {
          result = await tool.invoke(context, command, details);
        } finally {
          if (key) pending.delete(key);
        }
        const data =
          typeof result === "object" && result !== null
            ? (result as Record<string, unknown>)
            : undefined;
        if (
          name === "screenshot" &&
          params?.action === "active" &&
          data?.success &&
          data.sendToLLM &&
          typeof data.tabId === "number" &&
          typeof data.url === "string"
        ) {
          screenshotTab = { id: data.tabId, url: data.url };
        }
        if (
          !full &&
          name === "skill" &&
          params?.action === "load" &&
          typeof params.name === "string" &&
          data?.success
        ) {
          const skill = await skillManager.getSkill(params.name);
          loadedSkills.delete(params.name);
          if (skill?.metadata.enabled && skill.scripts.length)
            loadedSkills.set(params.name, skill.scripts);
        }
        const progressHint = progress.observe(name, params ?? {}, result);
        if (progress.accessBlocked || progress.paused("evaluate_script"))
          blocked = true;
        // A page may require human input even when reading it succeeded.
        const text =
          typeof result === "string" ? result : (data?.markdown ?? data?.data);
        if (
          data?.success === false ||
          (typeof text === "string" &&
            /captcha|verify you are human|人机验证|验证码/i.test(text))
        )
          blocked = true;
        if (!progressHint) return result;
        return data && !Array.isArray(data)
          ? { ...data, progressHint }
          : { result, progressHint };
      },
    };
  });
}
