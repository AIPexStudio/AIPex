import "dotenv/config";

export interface OpenAiTool {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: {
      name: string;
      arguments: string;
    };
  }>;
  tool_call_id?: string;
}

export interface DeepSeekResponse {
  content: string;
  toolCalls: Array<{
    id: string;
    name: string;
    argumentsRaw: string;
    argumentsParsed: Record<string, unknown>;
  }>;
  finishReason: string | null;
  latencyMs: number;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    cachedTokens: number;
    cacheMissTokens: number;
  };
}

function getConfig() {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    throw new Error("Missing DEEPSEEK_API_KEY in environment / .env");
  }
  const baseUrl = (
    process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com"
  ).replace(/\/+$/, "");
  const model = process.env.DEEPSEEK_MODEL || "deepseek-chat";
  const judgeModel = process.env.DEEPSEEK_JUDGE_MODEL || "deepseek-v4-pro";
  return { apiKey, baseUrl, model, judgeModel };
}

function sanitizeJsonSchema(node: unknown): unknown {
  if (Array.isArray(node)) {
    return node.map(sanitizeJsonSchema);
  }
  if (!node || typeof node !== "object") {
    return node;
  }
  const src = node as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(src)) {
    // Strip JSON Schema meta fields that strict OpenAI tool validators sometimes reject
    if (k === "$schema" || (k === "additionalProperties" && v === false)) {
      if (k === "$schema") continue;
    }
    if (k === "exclusiveMinimum" || k === "exclusiveMaximum") continue;
    out[k] = sanitizeJsonSchema(v);
  }
  if (out.type === "object" && !out.properties) {
    out.properties = {};
  }
  return out;
}

export function mcpToolToOpenAiTool(tool: {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}): OpenAiTool {
  const rawParams = tool.inputSchema ?? { type: "object", properties: {} };
  const sanitized = sanitizeJsonSchema(rawParams) as Record<string, unknown>;
  if (!sanitized.type) sanitized.type = "object";
  if (!sanitized.properties) sanitized.properties = {};

  return {
    type: "function",
    function: {
      name: tool.name,
      description: (tool.description || tool.name).slice(0, 1024),
      parameters: sanitized,
    },
  };
}

export async function callDeepSeek(options: {
  messages: ChatMessage[];
  tools?: OpenAiTool[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
  thinkingDisabled?: boolean;
}): Promise<DeepSeekResponse> {
  const cfg = getConfig();
  const model = options.model || cfg.model;

  const body: Record<string, unknown> = {
    model,
    messages: options.messages,
    temperature: options.temperature ?? 0,
    max_tokens: options.maxTokens ?? 1024,
  };
  if (options.tools && options.tools.length > 0) {
    body.tools = options.tools;
  }
  if (options.thinkingDisabled) {
    body.thinking = { type: "disabled" };
  }

  let lastErr: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    const t0 = performance.now();
    try {
      const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      const latencyMs = performance.now() - t0;

      if (res.status === 429 || res.status >= 500) {
        const text = await res.text();
        lastErr = new Error(
          `DeepSeek HTTP ${res.status}: ${text.slice(0, 300)}`,
        );
        const delay = 1000 * 2 ** attempt;
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`DeepSeek HTTP ${res.status}: ${text.slice(0, 400)}`);
      }

      const data = (await res.json()) as {
        choices?: Array<{
          message?: {
            content?: string | null;
            tool_calls?: Array<{
              id: string;
              type: string;
              function: { name: string; arguments: string };
            }>;
          };
          finish_reason?: string | null;
        }>;
        usage?: {
          prompt_tokens?: number;
          completion_tokens?: number;
          total_tokens?: number;
          prompt_cache_hit_tokens?: number;
          prompt_cache_miss_tokens?: number;
          prompt_tokens_details?: { cached_tokens?: number };
        };
      };

      const choice = data.choices?.[0];
      const msg = choice?.message;
      const toolCalls = (msg?.tool_calls ?? []).map((tc) => {
        let parsed: Record<string, unknown> = {};
        try {
          parsed = tc.function.arguments
            ? (JSON.parse(tc.function.arguments) as Record<string, unknown>)
            : {};
        } catch {
          parsed = {};
        }
        return {
          id: tc.id,
          name: tc.function.name,
          argumentsRaw: tc.function.arguments || "{}",
          argumentsParsed: parsed,
        };
      });

      const promptTokens = data.usage?.prompt_tokens ?? 0;
      const cachedTokens =
        data.usage?.prompt_cache_hit_tokens ??
        data.usage?.prompt_tokens_details?.cached_tokens ??
        0;
      const cacheMissTokens =
        data.usage?.prompt_cache_miss_tokens ??
        Math.max(0, promptTokens - cachedTokens);

      return {
        content: msg?.content ?? "",
        toolCalls,
        finishReason: choice?.finish_reason ?? null,
        latencyMs,
        usage: {
          promptTokens,
          completionTokens: data.usage?.completion_tokens ?? 0,
          totalTokens: data.usage?.total_tokens ?? 0,
          cachedTokens,
          cacheMissTokens,
        },
      };
    } catch (err) {
      lastErr = err;
      if (attempt === 3) break;
      const delay = 1000 * 2 ** attempt;
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

export function getDeepSeekModels() {
  const cfg = getConfig();
  return { agentModel: cfg.model, judgeModel: cfg.judgeModel };
}
