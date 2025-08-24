import { chatSimple } from "../services/llm.js";

async function main() {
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
    });
    console.log(JSON.stringify({ ok: true, model, content }, null, 2));
    process.exit(0);
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
}

main();
