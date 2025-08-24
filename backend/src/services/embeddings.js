import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { embedText } from "./llm.js";

function hash(text) {
  return crypto
    .createHash("sha256")
    .update(text || "", "utf8")
    .digest("hex");
}

async function loadStore(file) {
  try {
    const buf = await fs.readFile(file, "utf8");
    return JSON.parse(buf);
  } catch {
    return {};
  }
}

async function saveStore(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(data, null, 2), "utf8");
}

export async function getOrCreateEmbedding(text, dataDir, model) {
  const key = hash(text);
  const storePath = path.join(dataDir, "embeddings.json");
  const store = await loadStore(storePath);
  if (store[key]?.vec?.length) return store[key].vec;

  const vec = await embedText(text, model);
  store[key] = {
    vec,
    model: model || process.env.EMBEDDING_MODEL,
    ts: Date.now(),
  };
  await saveStore(storePath, store);
  return vec;
}
