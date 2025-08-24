import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { chatSimple } from "./llm.js";

function sha(data) {
  return crypto.createHash("sha256").update(data, "utf8").digest("hex");
}

async function loadJson(file) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    return {};
  }
}
async function saveJson(file, obj) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(obj, null, 2), "utf8");
}

const DEBUG_CERT = (process.env.AI_CERT_DEBUG || "0") === "1";

async function debugLogCert(dataDir, event, payload = {}) {
  if (!DEBUG_CERT) return;
  try {
    const logDir = path.join(dataDir, "logs");
    await fs.mkdir(logDir, { recursive: true });
    const line =
      JSON.stringify({ ts: new Date().toISOString(), event, ...payload }) +
      "\n";
    await fs.appendFile(path.join(logDir, "cert_enrichment.log"), line, "utf8");
    // Console echo for live visibility
    console.log("[cert-debug]", event, payload);
  } catch {
    // ignore logging errors
  }
}

// Optional: quick web enrichment for certification significance
async function enrichCerts(certNames = [], dataDir) {
  const key = process.env.BING_SEARCH_KEY;
  const endpoint =
    process.env.BING_SEARCH_ENDPOINT ||
    "https://api.bing.microsoft.com/v7.0/search";
  if (!key || certNames.length === 0) {
    await debugLogCert(dataDir, "enrichCerts:skip", {
      reason: !key ? "no-key" : "no-certs",
    });
    return {};
  }
  const results = {};
  await debugLogCert(dataDir, "enrichCerts:start", {
    count: certNames.length,
    certs: certNames,
  });
  for (const cert of certNames) {
    const started = Date.now();
    const url = `${endpoint}?q=${encodeURIComponent(
      cert + " certification significance industry relevance"
    )}&mkt=en-US&count=3`;
    try {
      await debugLogCert(dataDir, "enrichCerts:fetch", { cert, url });
      const resp = await fetch(url, {
        headers: { "Ocp-Apim-Subscription-Key": key },
      });
      const ms = Date.now() - started;
      let status = resp.status;
      let data = null;
      try {
        data = await resp.json();
      } catch {}
      const top = data?.webPages?.value?.[0];
      if (top) {
        results[cert] = {
          title: top.name,
          snippet: top.snippet,
          url: top.url,
        };
      }
      await debugLogCert(dataDir, "enrichCerts:done", {
        cert,
        status,
        ms,
        hit: !!top,
        title: top?.name,
        url: top?.url,
      });
    } catch (err) {
      const ms = Date.now() - started;
      await debugLogCert(dataDir, "enrichCerts:error", {
        cert,
        ms,
        error: String(err?.message || err),
      });
    }
  }
  return results;
}

function buildPrompt({ role, applicant, certInfo }) {
  const roleJson = JSON.stringify(role);
  const applicantJson = JSON.stringify(applicant);
  const certInfoJson = JSON.stringify(certInfo || {});

  const system = `You are an ATS-style hiring assistant.
- Analyze a job role and one applicant resume.
- Consider: role intent, required vs. preferred skills, certifications significance, keywords, and seniority.
- Give small experience bonus (e.g., 3–8 years => +5%) but do not overfit just on years.
- Certifications: use provided certInfo to gauge significance; if missing, infer conservatively.
- Return STRICT JSON only with the schema below. No prose.`;

  const user = `
ROLE:
${roleJson}

APPLICANT:
${applicantJson}

CERT_INFO (optional enrichment):
${certInfoJson}

Scoring rubric (0..100 overall):
- skillsMatch: 0..100 coverage of required skills & relevant preferred skills
- certsRelevance: 0..100 based on certification significance and role fit
- keywordAlignment: 0..100 based on explicit keyword overlap and semantic alignment
- experienceScore: 0..100 normalize years vs role seniority; include small bonus for 3–8 years (≈+5%)
- risks: short bullet risks/concerns
- rationale: 2–3 lines, concise

Output JSON ONLY:
{
  "skillsMatch": number,
  "certsRelevance": number,
  "keywordAlignment": number,
  "experienceScore": number,
  "overall": number,
  "rationale": string,
  "risks": string[]
}`;

  return { system, user };
}

function parseJsonSafe(text) {
  try {
    return JSON.parse(text);
  } catch {
    // Try to extract the first JSON block
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1));
      } catch {}
    }
    return null;
  }
}

export async function scoreApplicantLLM({ role, applicant, dataDir }) {
  const certSet = new Set(
    [
      ...(role.certifications || []),
      ...(applicant.certifications || []),
    ].filter(Boolean)
  );
  const certInfo = await enrichCerts([...certSet], dataDir);

  const cachePath = path.join(dataDir, "ai_scores.json");
  const cache = await loadJson(cachePath);

  const keyPayload = {
    roleId: role.id,
    applicantId: applicant.id,
    model: process.env.CHAT_MODEL || "gpt-4o-mini",
    roleFields: {
      title: role.title,
      requiredSkills: role.requiredSkills,
      keywords: role.keywords,
      certifications: role.certifications,
    },
    applicantFields: {
      skills: applicant.skills,
      certs: applicant.certifications,
      years: applicant.experienceYears,
    },
    certInfoHash: sha(JSON.stringify(certInfo || {})),
  };
  const cacheKey = sha(JSON.stringify(keyPayload));
  if (cache[cacheKey]) return cache[cacheKey];

  const { system, user } = buildPrompt({ role, applicant, certInfo });
  const content = await chatSimple({
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    temperature: 0,
    maxTokens: 500,
  });

  let parsed = parseJsonSafe(content || "");
  if (!parsed) {
    // One retry with stricter instruction
    const content2 = await chatSimple({
      messages: [
        { role: "system", content: system },
        {
          role: "user",
          content: user + "\nReturn JSON only. No backticks. No explanations.",
        },
      ],
      temperature: 0,
      maxTokens: 500,
    });
    parsed = parseJsonSafe(content2 || "");
  }

  // Minimal validation + clamp
  const clamp = (n) => Math.max(0, Math.min(100, Number(n || 0)));
  const result = parsed
    ? {
        skillsMatch: clamp(parsed.skillsMatch),
        certsRelevance: clamp(parsed.certsRelevance),
        keywordAlignment: clamp(parsed.keywordAlignment),
        experienceScore: clamp(parsed.experienceScore),
        overall: clamp(parsed.overall),
        rationale: String(parsed.rationale || ""),
        risks: Array.isArray(parsed.risks) ? parsed.risks.map(String) : [],
      }
    : {
        skillsMatch: 0,
        certsRelevance: 0,
        keywordAlignment: 0,
        experienceScore: 0,
        overall: 0,
        rationale: "",
        risks: [],
      };

  cache[cacheKey] = result;
  await saveJson(cachePath, cache);
  return result;
}
