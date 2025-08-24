import { Router } from "express";
import fs from "fs";
import path from "path";

const router = Router();

const filePath = (dataDir) => path.join(dataDir, "applicants.json");

router.get("/", (req, res, next) => {
  try {
    const p = filePath(req.context.dataDir);
    if (!fs.existsSync(p)) return res.json([]);
    const data = JSON.parse(fs.readFileSync(p, "utf-8"));
    res.json(data);
  } catch (e) {
    next(e);
  }
});

router.post("/", (req, res, next) => {
  try {
    const p = filePath(req.context.dataDir);
    const list = Array.isArray(req.body) ? req.body : [req.body];
    fs.writeFileSync(p, JSON.stringify(list, null, 2));
    res.status(201).json({ saved: list.length });
  } catch (e) {
    next(e);
  }
});

export default router;
