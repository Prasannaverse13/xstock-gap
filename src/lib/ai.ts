// OpenAI compatible chat client with tool calling, server only.
// Works with OpenAI, OpenRouter, Groq, Together, Gemini's OpenAI endpoint, a local Ollama, etc.
//   AI_API_KEY   your key
//   AI_BASE_URL  default https://api.openai.com/v1
//   AI_MODEL     default gpt-4o-mini
// With no key, callers fall back to a deterministic, data only summary.

import "server-only";

export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

export type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };

export type ToolDef = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
};

export function aiEnabled() {
  return !!process.env.AI_API_KEY?.trim();
}

export function aiModel() {
  return process.env.AI_MODEL?.trim() || "gpt-4o-mini";
}

export async function chat(messages: ChatMessage[], opts: { tools?: ToolDef[]; temperature?: number; json?: boolean; maxTokens?: number } = {}) {
  const base = (process.env.AI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/$/, "");
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.AI_API_KEY}` },
    body: JSON.stringify({
      model: aiModel(),
      messages,
      temperature: opts.temperature ?? 0.2,
      max_tokens: opts.maxTokens ?? 1400,
      ...(opts.tools?.length
        ? { tools: opts.tools.map((t) => ({ type: "function", function: t })), tool_choice: "auto" }
        : {}),
      ...(opts.json ? { response_format: { type: "json_object" } } : {}),
    }),
  });
  if (!res.ok) throw new Error(`AI API ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const msg = data?.choices?.[0]?.message || {};
  return { content: (msg.content as string | null) ?? null, toolCalls: (msg.tool_calls as ToolCall[] | undefined) ?? [] };
}

/**
 * Run a tool calling loop: the model calls tools, we execute them, until it answers.
 * Returns the final text and every tool call made, in order.
 */
export async function runAgent(opts: {
  system: string;
  user: string;
  tools: ToolDef[];
  execute: (name: string, args: any) => Promise<unknown>;
  maxSteps?: number;
}) {
  const messages: ChatMessage[] = [
    { role: "system", content: opts.system },
    { role: "user", content: opts.user },
  ];
  const trace: { name: string; args: any; ok: boolean }[] = [];
  for (let step = 0; step < (opts.maxSteps ?? 8); step++) {
    const r = await chat(messages, { tools: opts.tools, maxTokens: 1800 });
    if (!r.toolCalls.length) return { text: r.content || "", trace };
    messages.push({ role: "assistant", content: r.content, tool_calls: r.toolCalls });
    const results = await Promise.all(
      r.toolCalls.map(async (tc) => {
        let args: any = {};
        try { args = JSON.parse(tc.function.arguments || "{}"); } catch { args = {}; }
        try {
          const out = await opts.execute(tc.function.name, args);
          trace.push({ name: tc.function.name, args, ok: true });
          return { id: tc.id, content: JSON.stringify(out).slice(0, 14000) };
        } catch (e: any) {
          trace.push({ name: tc.function.name, args, ok: false });
          return { id: tc.id, content: JSON.stringify({ error: String(e?.message || e) }) };
        }
      })
    );
    for (const x of results) messages.push({ role: "tool", tool_call_id: x.id, content: x.content });
  }
  const final = await chat([...messages, { role: "user", content: "Write the final answer now from the tool results you have." }]);
  return { text: final.content || "", trace };
}
