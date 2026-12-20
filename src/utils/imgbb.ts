import axios from "axios";
import { env } from "../config/env.js";
import { ApiError } from "./ApiError.js";

export async function uploadImageToImgBB(
  fileBuffer: Buffer,
  fileName: string
): Promise<string> {
  if (!env.IMGBB_API_KEY) {
    throw ApiError.internal("ImgBB API key is not configured on the server.");
  }

  const formData = new URLSearchParams();
  formData.append("image", fileBuffer.toString("base64"));
  formData.append("name", fileName.replace(/\.[^/.]+$/, ""));

  const response = await axios.post(
    `https://api.imgbb.com/1/upload?key=${encodeURIComponent(env.IMGBB_API_KEY)}`,
    formData,
    {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      timeout: 20000,
    }
  );

  const imageUrl: string | undefined = response.data?.data?.display_url || response.data?.data?.url;
  if (!imageUrl) {
    throw ApiError.internal("Failed to retrieve uploaded image URL from ImgBB.");
  }
  return imageUrl;
}
