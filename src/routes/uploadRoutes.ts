// Image upload route (ImgBB). The client sends a base64 image,
// we upload it to ImgBB with the server-side key and return the URL.
import { Router } from "express";
import { requireAuth } from "../middleware/auth";

const router = Router();
router.use(requireAuth);

router.post("/upload/image", async (req, res) => {
  const image = String(req.body.image || "");
  if (!image) return res.status(400).json({ message: "Image is required" });

  const apiKey = process.env.IMGBB_API_KEY;
  if (!apiKey) {
    // Demo mode: return the image itself so the form still works.
    // Add IMGBB_API_KEY in production for real hosted URLs.
    return res.json({ url: image, demo: true });
  }

  try {
    const base64 = image.includes(",") ? image.split(",")[1] : image;
    const form = new URLSearchParams();
    form.append("image", base64);
    const response = await fetch(`https://api.imgbb.com/1/upload?key=${apiKey}`, {
      method: "POST",
      body: form,
    });
    const data: any = await response.json();
    if (!data?.data?.url) throw new Error("ImgBB upload failed");
    return res.json({ url: data.data.url, demo: false });
  } catch (error) {
    console.error("ImgBB upload failed:", error);
    return res.status(500).json({ message: "Image upload failed. Please try again." });
  }
});

export default router;
