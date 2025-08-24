import { Router } from "express";
import path from "node:path";
import fs from "node:fs/promises";
import { getOrCreateEmbedding } from "../services/embeddings.js";
import { cosineSimilarity } from "../utils/similarity.js";
import { scoreApplicantLLM } from "../services/aiScoring.js";

const router = Router();

async function loadJson(file) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    return [];
  }
}

// POST /api/match/ai { roleId: string }
router.post("/", async (req, res, next) => {
  try {
    const { roleId } = req.body || {};
    if (!roleId) return res.status(400).json({ error: "roleId is required" });

    const dataDir = req.context.dataDir;
    const roles = await loadJson(path.join(dataDir, "roles.json"));
    const applicants = await loadJson(path.join(dataDir, "applicants.json"));

    const role = roles.find((r) => r.id === roleId);
    if (!role) return res.status(404).json({ error: "Role not found" });

    const roleText = [
      role.title,
      role.summary,
      (role.requiredSkills || []).join(", "),
      (role.keywords || []).join(", "),
      (role.certifications || []).join(", "),
    ]
      .filter(Boolean)
      .join("\n");

    const roleVec = await getOrCreateEmbedding(roleText, dataDir);

    // Prefilter by cosine to control cost
    const prefiltered = [];
    for (const a of applicants) {
      const resumeText = [
        a.resumeText,
        (a.skills || []).join(", "),
        (a.certifications || []).join(", "),
      ]
        .filter(Boolean)
        .join("\n");
      const appVec = await getOrCreateEmbedding(resumeText, dataDir);
      const sim = cosineSimilarity(roleVec, appVec);
      prefiltered.push({ applicant: a, similarity: sim });
    }
    prefiltered.sort((x, y) => y.similarity - x.similarity);
    const topN = Number(process.env.AI_PREFILTER || 10);
    const candidates = prefiltered.slice(0, topN);

    // LLM scoring and final blend
    const wSim = Number(process.env.AI_WEIGHT_SIMILARITY || 0.6);
    const wLLM = Number(process.env.AI_WEIGHT_LLM || 0.4);

    const ranked = [];
    for (const { applicant, similarity } of candidates) {
      const ai = await scoreApplicantLLM({ role, applicant, dataDir });
      const final = wSim * similarity + wLLM * (ai.overall / 100);
      ranked.push({
        applicantId: applicant.id,
        name: applicant.name,
        email: applicant.email,
        features: {
          similarity: Number(similarity.toFixed(4)),
          ai: ai,
        },
        finalScore: Number(final.toFixed(4)),
      });
    }

    ranked.sort((a, b) => b.finalScore - a.finalScore);

    res.json({
      roleId,
      considered: prefiltered.length,
      evaluated: ranked.length,
      weights: { similarity: wSim, llm: wLLM },
      ranked,
    });
  } catch (e) {
    next(e);
  }
});

export default router;
