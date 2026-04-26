import OpenAI from "openai";

type ChatMessage = { role: "system" | "user"; content: string };

const NVIDIA_TIMEOUT_MS = Number(process.env.NVIDIA_TIMEOUT_MS ?? 20000);
const NVIDIA_MAX_RETRIES = Number(process.env.NVIDIA_MAX_RETRIES ?? 0);
const NVIDIA_ENABLE_THINKING = process.env.NVIDIA_ENABLE_THINKING === "true";
const NVIDIA_REASONING_EFFORT = process.env.NVIDIA_REASONING_EFFORT ?? "medium";
const AI_RATE_LIMIT_PER_MINUTE = Number(process.env.AI_RATE_LIMIT_PER_MINUTE ?? 10);
const RATE_LIMIT_WINDOW_MS = 60_000;

const aiRequestTimestamps: number[] = [];

function isAiRateLimited(now = Date.now()): boolean {
  while (aiRequestTimestamps.length && now - aiRequestTimestamps[0] >= RATE_LIMIT_WINDOW_MS) {
    aiRequestTimestamps.shift();
  }

  if (aiRequestTimestamps.length >= AI_RATE_LIMIT_PER_MINUTE) {
    return true;
  }

  aiRequestTimestamps.push(now);
  return false;
}

function extractJsonObject(text: string): string | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  return text.slice(start, end + 1);
}

export async function requestNvidiaJson<T>(messages: ChatMessage[]): Promise<T | null> {
  const apiKey = process.env.NVIDIA_API_KEY;
  if (!apiKey) return null;
  if (isAiRateLimited()) return null;

  try {
    const client = new OpenAI({
      apiKey,
      baseURL: "https://integrate.api.nvidia.com/v1",
      timeout: NVIDIA_TIMEOUT_MS,
      maxRetries: NVIDIA_MAX_RETRIES,
    });

    const payload: Record<string, unknown> = {
      model: process.env.NVIDIA_MODEL ?? "deepseek-ai/deepseek-v4-flash",
      messages,
      temperature: 0.2,
      top_p: 0.95,
      max_tokens: 1200,
      stream: false,
    };

    if (NVIDIA_ENABLE_THINKING) {
      payload.chat_template_kwargs = {
        thinking: true,
        reasoning_effort: NVIDIA_REASONING_EFFORT,
      };
    }

    const completion = await client.chat.completions.create(payload as never);

    const content = completion.choices?.[0]?.message?.content;
    if (!content) return null;

    const jsonText = extractJsonObject(content) ?? content;
    return JSON.parse(jsonText) as T;
  } catch {
    return null;
  }
}
