import { Router } from "express";
import { cosineSimilarity } from "../utils/similarity.js";

const router = Router();

router.post("/cosine", (req, res) => {
  const { a, b } = req.body || {};
  if (!Array.isArray(a) || !Array.isArray(b)) {
    return res.status(400).json({ error: "a and b must be number arrays" });
  }
  if (a.length !== b.length) {
    return res.status(400).json({ error: "a and b must have same length" });
  }
  const sim = cosineSimilarity(a.map(Number), b.map(Number));
  res.json({
    similarity: sim,
    similarityPercent: Math.round(sim * 10000) / 100,
  });
});

export default router;
