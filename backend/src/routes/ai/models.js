import { Router } from "express";
import { chatSimple } from "../../services/llm.js";

const router = Router();

router.get("/health", async (req, res, next) => {
  try {
    const model = process.env.CHAT_MODEL || "gpt-4o-mini";
    const content = await chatSimple({
      model,
      messages: [
        {
          role: "system",
          content: "You are a health-check probe. Respond with OK.",
        },
        { role: "user", content: "Ping" },
      ],
      temperature: 0,
    });
    res.json({ ok: true, model, content });
  } catch (e) {
    next(e);
  }
});

export default router;
