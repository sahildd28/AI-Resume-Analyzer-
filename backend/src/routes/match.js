import { Router } from "express";
import path from "node:path";
import fs from "node:fs/promises";
import { getOrCreateEmbedding } from "../services/embeddings.js";
import { cosineSimilarity } from "../utils/similarity.js";

const router = Router();

async function loadJson(file) {
  try {
    const txt = await fs.readFile(file, "utf8");
    return JSON.parse(txt);
  } catch {
    return null;
  }
}

// NOTE : Scoring is done here without ai

// POST /api/match { roleId: string }
router.post("/", async (req, res, next) => {
  try {
    const { roleId } = req.body || {};
    if (!roleId) return res.status(400).json({ error: "roleId is required" });

    const dataDir = req.context.dataDir;
    const rolesPath = path.join(dataDir, "roles.json");
    const applicantsPath = path.join(dataDir, "applicants.json");

    const roles = (await loadJson(rolesPath)) || [];
    const applicants = (await loadJson(applicantsPath)) || [];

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

    const ranked = [];
    for (const a of applicants) {
      const resumeText = [
        a.resumeText,
        (a.skills || []).join(", "),
        (a.certifications || []).join(", "),
      ]
        .filter(Boolean)
        .join("\n");

      const appVec = await getOrCreateEmbedding(resumeText, dataDir);
      const similarity = cosineSimilarity(roleVec, appVec);
      ranked.push({
        applicantId: a.id,
        name: a.name,
        email: a.email,
        features: { similarity: Number(similarity.toFixed(4)) },
        finalScore: Number(similarity.toFixed(4)),
      });
    }

    ranked.sort((x, y) => y.finalScore - x.finalScore);

    res.json({
      roleId,
      count: ranked.length,
      ranked,
    });
  } catch (e) {
    next(e);
  }
});

router.get("/", async (req, res, next) => {
  try {
    req.body = { roleId: req.query.roleId };
    return router.handle(req, res, next); // delegate to POST if you refactor, or duplicate logic
  } catch (e) {
    next(e);
  }
});

export default router;
