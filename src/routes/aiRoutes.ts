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

// Detect the language the user wrote in, so the reply matches:
// Bangla script -> Bangla, Roman Bengali (Banglish) -> Banglish, else English.
export type ChatLanguage = "bangla" | "banglish" | "english";

export function detectLanguage(message: string): ChatLanguage {
  if (/[\u0980-\u09FF]/.test(message)) return "bangla";
  const banglishWords = [
    "ami", "tumi", "apni", "ki", "ache", "chai", "dao", "koto", "dam",
    "bazar", "shobji", "sobji", "mach", "murgi", "chal", "dal", "dim",
    "dudh", "fol", "kinbo", "kinte", "lagbe", "bolo", "koro", "korbo",
    "hoy", "hobe", "na", "ar", "ebong", "kemon", "bhalo", "valo",
    "sosta", "taja", "ajke", "kalke", "saptaho", "mas", "taka", "offer ache",
    "dekhaw", "dekhao", "janaw", "janao", "bolen", "den", "nin", "khabar",
    "ranna", "bhat", "vat", "alu", "peyaj", "rosun", "morich", "holud",
  ];
  const words = message.toLowerCase().split(/[^a-z]+/);
  const hits = banglishWords.filter((w) => words.includes(w)).length;
  // One strong Banglish word is enough; weak words need two together
  const strong = ["ami", "tumi", "apni", "shobji", "sobji", "kinte", "kinbo", "lagbe", "ache", "chai", "bazar", "khabar", "dekhaw", "dekhao", "janaw", "kemon", "ajke", "saptaho"];
  if (strong.some((w) => words.includes(w)) || hits >= 2) return "banglish";
  return "english";
}

const languageRule: Record<ChatLanguage, string> = {
  bangla: "The user wrote in Bangla script. Reply ONLY in Bangla script (বাংলা). Product names may stay in English.",
  banglish: "The user wrote in Banglish (Bengali written with English letters, e.g. 'ami shobji kinte chai'). Reply ONLY in Banglish, same style. Do not reply in English or Bangla script. Product names may stay in English.",
  english: "The user wrote in English. Reply in English.",
};

// System prompt: the rules the AI must follow
function systemPrompt(catalogue: string, language: ChatLanguage): string {
  return [
    "You are the GreenBasket AI Grocery Assistant.",
    "Only answer questions about GreenBasket, groceries, food, recipes and shopping lists.",
    "If the question is not about groceries, politely say you can only help with grocery shopping.",
    "Use ONLY the real products below. Never invent prices, stock, discounts or offers.",
    "If a product is out of stock, suggest a similar available product.",
    "Keep answers short, friendly and helpful. Mention price and unit when you suggest a product.",
    "If the request is vague, ask one short clarifying question.",
    languageRule[language],
    "",
    "Real GreenBasket catalogue:",
    catalogue,
  ].join("\n");
}

// Demo answer without Gemini: search the catalogue by keywords
function localAnswer(message: string, products: Product[], language: ChatLanguage = "english"): string {
  const text = message.toLowerCase();
  const groceryWords = [
    "vegetable", "fruit", "milk", "egg", "rice", "bread", "apple", "banana",
    "mango", "fish", "meat", "snack", "juice", "tea", "honey", "cheese",
    "grocery", "shopping", "list", "meal", "breakfast", "lunch", "dinner",
    "offer", "deal", "discount", "fresh", "healthy", "price", "buy",
    // Banglish + Bangla grocery words
    "shobji", "sobji", "mach", "murgi", "chal", "dal", "dim", "dudh", "fol",
    "bazar", "khabar", "ranna", "alu", "peyaj", "kinbo", "kinte", "lagbe", "chai",
    "সবজি", "মাছ", "মুরগি", "চাল", "ডাল", "ডিম", "দুধ", "ফল", "বাজার", "খাবার", "কিনতে", "চাই", "দাম", "অফার",
  ];
  const isGrocery = groceryWords.some((w) => text.includes(w)) ||
    products.some((p) => text.includes(p.name.toLowerCase().split(" ").pop() || ""));
  if (!isGrocery) {
    if (language === "bangla") return "আমি শুধু GreenBasket-এ বাজারের কেনাকাটায় সাহায্য করতে পারি। তাজা সবজি, ফল, সাপ্তাহিক বাজারের তালিকা বা আজকের অফার সম্পর্কে জিজ্ঞেস করুন!";
    if (language === "banglish") return "Ami shudhu GreenBasket e bazar kenakatay help korte pari. Taja shobji, fol, saptahik bazarer list ba ajker offer niye jiggesh koro!";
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
  if (language === "bangla") return `আপনার জন্য কিছু তাজা পণ্য:\n${lines.join("\n")}\nShop পেজ থেকে কার্টে যোগ করতে পারবেন।`;
  if (language === "banglish") return `Tomar jonno kichu taja product:\n${lines.join("\n")}\nShop page theke cart e add korte parba.`;
  return `Here are some fresh picks for you:\n${lines.join("\n")}\nYou can add them to your cart from the Shop page.`;
}

router.post("/ai/chat", async (req, res) => {
  const message = String(req.body.message || "").trim();
  if (!message) return res.status(400).json({ message: "Please write a message" });

  const language = detectLanguage(message);
  const products = await getAll<Product>("products");
  const catalogue = products
    .map((p) => `${p.name} | ${p.categoryName} | $${(p.discountPrice ?? p.price).toFixed(2)}/${p.unit} | stock ${p.stock} | ${p.storeName}`)
    .join("\n");

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.json({ reply: localAnswer(message, products, language), source: "catalogue" });
  }

  try {
    const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt(catalogue, language) }] },
          contents: [{ role: "user", parts: [{ text: message }] }],
        }),
      }
    );
    if (!response.ok) throw new Error(`Gemini error ${response.status}`);
    const data: any = await response.json();
    const reply =
      data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("") ||
      localAnswer(message, products, language);
    return res.json({ reply, source: "gemini" });
  } catch (error) {
    // Never break the chat: fall back to the catalogue answer
    console.error("Gemini request failed:", error);
    return res.json({ reply: localAnswer(message, products, language), source: "catalogue" });
  }
});

export default router;
