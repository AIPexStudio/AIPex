import { callDeepSeek, getDeepSeekModels } from "../llm/deepseek.js";
import type { JudgeResult, RunResult } from "../types.js";

function sanitizeForBlindJudge(text: string): string {
  return text
    .replace(/\baipex(?:-mcp-bridge)?\b/gi, "[BROWSER_AGENT]")
    .replace(/\bplaywright(?:-mcp)?\b/gi, "[BROWSER_AGENT]")
    .replace(/\bsearch_elements\b/g, "[INSPECT]")
    .replace(/\bbrowser_snapshot\b/g, "[INSPECT]");
}

export async function blindJudgeWebVoyager(
  taskQuestion: string,
  startingUrl: string,
  result: RunResult,
): Promise<JudgeResult> {
  const { judgeModel } = getDeepSeekModels();
  const payload = {
    taskQuestion,
    startingUrl,
    stopReason: result.stopReason,
    visitedUrls: result.visitedUrls.slice(0, 15),
    finalAnswer: sanitizeForBlindJudge(result.finalAnswer || "(empty answer)"),
    errorsCount: result.errors.length,
  };

  const sys = `You are a strict, impartial benchmark judge evaluating an anonymized web browser agent's answer to a WebVoyager task.
You do NOT know which browser automation tool produced the answer.
Pass criteria:
- PASS only if finalAnswer provides concrete, specific, verifiable information/results (exact names, URLs, numbers, definitions, IPA, counts, translations, etc.) that actually satisfies ALL constraints of taskQuestion.
- FAIL if the answer is empty, vague, hallucinates a refusal, reports a bot-block/CAPTCHA dead end, times out without finding the answer, or misses a major constraint (e.g., asked for both Chinese and French translations but only gave one).
Return STRICT JSON ONLY with no markdown fences:
{"pass": boolean, "confidence": "high" | "medium" | "low", "rationale": "1-2 concise sentences"}`;

  const res = await callDeepSeek({
    model: judgeModel,
    messages: [
      { role: "system", content: sys },
      { role: "user", content: JSON.stringify(payload, null, 2) },
    ],
    temperature: 0,
    maxTokens: 1024,
    thinkingDisabled: true,
  });

  const raw = res.content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    const parsed = JSON.parse(raw) as Partial<JudgeResult>;
    return {
      pass: Boolean(parsed.pass),
      confidence:
        parsed.confidence === "high" ||
        parsed.confidence === "medium" ||
        parsed.confidence === "low"
          ? parsed.confidence
          : "medium",
      rationale: String(parsed.rationale || "").slice(0, 500),
      model: judgeModel,
      judgedAt: new Date().toISOString(),
    };
  } catch {
    return {
      pass: false,
      confidence: "low",
      rationale: `Judge JSON parse failed: ${raw.slice(0, 200)}`,
      model: judgeModel,
      judgedAt: new Date().toISOString(),
    };
  }
}
