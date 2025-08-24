import OpenAI from "openai";

const baseURL =
  process.env.GITHUB_MODELS_BASE_URL || "https://models.inference.ai.azure.com";
// const apiKey = process.env.GITHUB_TOKEN || "";
const apiKey = process.env.GITHUB_TOKEN ;

const enabled = !!apiKey;
const openai = enabled ? new OpenAI({ baseURL, apiKey }) : null;

function ensureEnabled() {
  if (!enabled) throw new Error("AI disabled: missing GITHUB_TOKEN");
}

export async function chatSimple({
  model,
  messages,
  temperature = 0,
  maxTokens,
} = {}) {
  ensureEnabled();
  const usedModel = model || process.env.CHAT_MODEL || "gpt-4o-mini";
  const resp = await openai.chat.completions.create({
    model: usedModel,
    messages,
    temperature,
    ...(maxTokens ? { max_tokens: maxTokens } : {}),
  });
  return resp.choices?.[0]?.message?.content?.toString().trim() ?? "";
}

export async function embedText(text, model) {
  const usedModel =
    model || process.env.EMBEDDING_MODEL || "text-embedding-3-small";
  const resp = await openai.embeddings.create({
    model: usedModel,
    input: text ?? "",
  });
  return resp.data?.[0]?.embedding || [];
}
