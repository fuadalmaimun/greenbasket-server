// ---------------------------------------------------------------
// AI Grocery Assistant (Google Gemini).
// The Gemini key stays on the server only - never in the client.
// If GEMINI_API_KEY is empty we answer from the real catalogue
// with simple keyword matching, so the chat still works in demo.
// ---------------------------------------------------------------
import { Router } from "express";
import { Product } from "../types";
import { getAll } from "../utils/store";

const router = Router();

// System prompt: the rules the AI must follow
function systemPrompt(catalogue: string): string {
  return [
    "You are the GreenBasket AI Grocery Assistant.",
    "Only answer questions about GreenBasket, groceries, food, recipes and shopping lists.",
    "If the question is not about groceries, politely say you can only help with grocery shopping.",
    "Use ONLY the real products below. Never invent prices, stock, discounts or offers.",
    "If a product is out of stock, suggest a similar available product.",
    "Keep answers short, friendly and helpful. Mention price and unit when you suggest a product.",
    "If the request is vague, ask one short clarifying question.",
    "",
    "Real GreenBasket catalogue:",
    catalogue,
  ].join("\n");
}

// Demo answer without Gemini: search the catalogue by keywords
function localAnswer(message: string, products: Product[]): string {
  const text = message.toLowerCase();
  const groceryWords = [
    "vegetable", "fruit", "milk", "egg", "rice", "bread", "apple", "banana",
    "mango", "fish", "meat", "snack", "juice", "tea", "honey", "cheese",
    "grocery", "shopping", "list", "meal", "breakfast", "lunch", "dinner",
    "offer", "deal", "discount", "fresh", "healthy", "price", "buy",
  ];
  const isGrocery = groceryWords.some((w) => text.includes(w)) ||
    products.some((p) => text.includes(p.name.toLowerCase().split(" ").pop() || ""));
  if (!isGrocery) {
    return "I can only help with grocery shopping on GreenBasket. Ask me about fresh vegetables, fruits, weekly shopping lists or today's offers!";
  }

  let matches = products.filter(
    (p) => p.stock > 0 &&
      (text.includes(p.category.replace("-", " ")) ||
        text.includes(p.categoryName.toLowerCase()) ||
        p.name.toLowerCase().split(" ").some((w) => w.length > 3 && !["fresh","green","sweet","ripe","pure","farm"].includes(w) && text.includes(w)))
  );
  if (text.includes("offer") || text.includes("deal") || text.includes("discount")) {
    matches = products.filter((p) => p.discountPrice && p.stock > 0);
  }
  if (matches.length === 0) {
    matches = products.filter((p) => p.featured && p.stock > 0);
  }

  const lines = matches.slice(0, 4).map(
    (p) => `- ${p.name}: $${(p.discountPrice ?? p.price).toFixed(2)} / ${p.unit} (${p.storeName}, ${p.stock} in stock)`
  );
  return `Here are some fresh picks for you:\n${lines.join("\n")}\nYou can add them to your cart from the Shop page.`;
}

router.post("/ai/chat", async (req, res) => {
  const message = String(req.body.message || "").trim();
  if (!message) return res.status(400).json({ message: "Please write a message" });

  const products = await getAll<Product>("products");
  const catalogue = products
    .map((p) => `${p.name} | ${p.categoryName} | $${(p.discountPrice ?? p.price).toFixed(2)}/${p.unit} | stock ${p.stock} | ${p.storeName}`)
    .join("\n");

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.json({ reply: localAnswer(message, products), source: "catalogue" });
  }

  try {
    const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt(catalogue) }] },
          contents: [{ role: "user", parts: [{ text: message }] }],
        }),
      }
    );
    if (!response.ok) throw new Error(`Gemini error ${response.status}`);
    const data: any = await response.json();
    const reply =
      data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("") ||
      localAnswer(message, products);
    return res.json({ reply, source: "gemini" });
  } catch (error) {
    // Never break the chat: fall back to the catalogue answer
    console.error("Gemini request failed:", error);
    return res.json({ reply: localAnswer(message, products), source: "catalogue" });
  }
});

export default router;
