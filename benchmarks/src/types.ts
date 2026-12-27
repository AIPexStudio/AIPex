export type RunnerName = "aipex" | "playwright";
export type SuiteName = "miniwob" | "capabilities" | "webvoyager" | "pilot";

export interface ToolCallRecord {
  turn: number;
  name: string;
  args: Record<string, unknown>;
  latencyMs: number;
  rawPayloadChars: number;
  sentPayloadChars: number;
  truncated: boolean;
  hadImage: boolean;
  imageBytes: number;
  isError: boolean;
  preview: string;
  progressHint?: string;
  suppressed?: boolean;
}

export interface LlmCallRecord {
  turn: number;
  latencyMs: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  cachedTokens: number;
  cacheMissTokens: number;
  finishReason: string | null;
  pausedTools?: string[];
}

export interface RunResult {
  maxTurns?: number;
  timeoutMs?: number;
  taskId: string;
  suite: "miniwob" | "capabilities" | "webvoyager";
  category: string;
  runner: RunnerName;
  runOrder: number; // 1 = ran first for this task, 2 = ran second
  runId: string;
  startUrl: string;
  prompt: string;
  pass: boolean;
  oracleDone: boolean;
  oracleReason: string | null;
  oracleDetails?: Record<string, unknown>;
  finalAnswer: string;
  stopReason: "oracle_done" | "agent_done" | "max_turns" | "timeout" | "error";
  turns: number;
  toolCallCount: number;
  setupMs: number;
  wallTimeMs: number;
  timeToOracleMs: number | null;
  totalLlmTimeMs: number;
  totalToolTimeMs: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalTokens: number;
  cachedPromptTokens: number;
  cacheMissPromptTokens: number;
  totalRawPayloadChars: number;
  totalSentPayloadChars: number;
  maxSinglePayloadChars: number;
  truncatedSnapshots: number;
  screenshotCount: number;
  visitedUrls: string[];
  errors: string[];
  toolCalls: ToolCallRecord[];
  llmCalls: LlmCallRecord[];
  startedAt: string;
  finishedAt: string;
  judge?: JudgeResult;
}

export interface JudgeResult {
  pass: boolean;
  confidence: "high" | "medium" | "low";
  rationale: string;
  model: string;
  judgedAt: string;
}

export interface MiniWobTask {
  id: string;
  suite: "miniwob";
  taskName: string;
  category: string;
  seed: string;
  urlPath: string;
  prompt: string;
  maxTurns: number;
  timeoutMs: number;
}

export interface CapabilityTask {
  id: string;
  suite: "capabilities";
  category: string;
  title: string;
  urlPath: string;
  prompt: string;
  maxTurns: number;
  timeoutMs: number;
}

export interface WebVoyagerTask {
  id: string;
  suite: "webvoyager";
  web_name: string;
  web: string;
  ques: string;
  category: string;
  maxTurns: number;
  timeoutMs: number;
}

export type AnyTask = MiniWobTask | CapabilityTask | WebVoyagerTask;
