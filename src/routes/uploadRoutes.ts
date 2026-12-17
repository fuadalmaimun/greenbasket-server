// Image upload routes (ImgBB). The client sends a base64 image,
// we upload it to ImgBB with the server-side key and return the URL.
// The key never reaches the browser.
import { Router } from "express";
import { requireAuth } from "../middleware/auth";

const router = Router();

// Only real image data URLs, with a size cap (base64 is ~4/3 of file size)
function validateImage(image: string, maxMb: number): string {
  const match = image.match(/^data:image\/(jpeg|jpg|png|webp|gif);base64,/);
  if (!match) return "Please upload a JPG, PNG, WebP or GIF image";
  const base64 = image.slice(match[0].length);
  const sizeMb = (base64.length * 3) / 4 / (1024 * 1024);
  if (sizeMb > maxMb) return `Image must be smaller than ${maxMb}MB`;
  return "";
}

async function uploadToImgbb(image: string) {
  const apiKey = process.env.IMGBB_API_KEY?.trim();
  if (!apiKey) {
    // Demo mode: return the image itself so the form still works.
    return { url: image, demo: true };
  }
  const base64 = image.includes(",") ? image.split(",")[1] : image;
  const form = new FormData();
  form.append("image", base64);
  const response = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(30000),
  });
  const data: any = await response.json();
  if (!data?.data?.url) {
    const reason = data?.error?.message || data?.status_txt || `HTTP ${response.status}`;
    throw new Error(`ImgBB upload failed: ${reason}`);
  }
  return { url: data.data.url, demo: false };
}

async function handleUpload(req: any, res: any, maxMb: number) {
  const image = String(req.body.image || "");
  if (!image) return res.status(400).json({ message: "Image is required" });
  const error = validateImage(image, maxMb);
  if (error) return res.status(400).json({ message: error });
  try {
    return res.json(await uploadToImgbb(image));
  } catch (uploadError) {
    console.error("ImgBB upload failed:", uploadError);
    return res.status(500).json({ message: "Image upload failed. Please try again." });
  }
}

// Public upload for the register page (no account yet): smaller cap
router.post("/upload/public-image", (req, res) => handleUpload(req, res, 2));

// Logged-in upload for products, categories and profile photos
router.post("/upload/image", requireAuth, (req, res) => handleUpload(req, res, 5));

export default router;
