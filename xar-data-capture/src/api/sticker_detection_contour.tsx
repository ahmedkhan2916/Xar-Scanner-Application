import { fetch as expoFetch } from "expo/fetch";
import { File } from "expo-file-system";
import { Platform } from "react-native";

const serverUrl = process.env.EXPO_PUBLIC_XAR_SERVER_URL?.trim().replace(/\/+$/, "")
  || (Platform.OS === "web" ? "http://127.0.0.1:8000" : "");

export type StickerResult = {
  detected: boolean;
  capture_id?: string;
  normalized_image_available?: boolean;
  detail?: string;
};

export async function sendSticker(
  uri: string,
  operation: "shape" | "detect",
  signal: AbortSignal,
  metadata?: Record<string, string>,
): Promise<StickerResult> {
  if (!serverUrl) {
    throw new Error("Set EXPO_PUBLIC_XAR_SERVER_URL to your scanner server address.");
  }

  const form = new FormData();
  if (Platform.OS === "web") {
    const image = await fetch(uri, { signal });
    if (!image.ok) throw new Error("Could not read the captured image.");
    form.append("file", await image.blob(), "sticker.jpg");
  } else {
    form.append("file", new File(uri));
  }
  if (metadata) form.append("metadata", JSON.stringify(metadata));

  const response = await expoFetch(`${serverUrl}/api/sticker/${operation}`, {
    method: "POST",
    body: form,
    signal,
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(typeof result.detail === "string" ? result.detail : "Sticker upload failed.");
  }
  return result;
}
