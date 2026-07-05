// ============================================================
// SMRIJAAL AI — File Parsers
// Parse various file types into raw text for knowledge extraction
// ============================================================
import { GEMINI_MODEL } from "@/lib/llm/gemini";

// PDF Parser
export async function parsePDF(buffer: Buffer): Promise<string> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfParseModule = await import("pdf-parse") as any;
  const pdfParse = pdfParseModule.default || pdfParseModule;
  const data = await pdfParse(buffer);
  return data.text;
}

// DOCX Parser
export async function parseDOCX(buffer: Buffer): Promise<string> {
  const mammoth = await import("mammoth");
  const result = await mammoth.extractRawText({ buffer });
  return result.value;
}

// XLSX Parser
export async function parseXLSX(buffer: Buffer): Promise<string> {
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const texts: string[] = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const csv = XLSX.utils.sheet_to_csv(sheet);
    texts.push(`Sheet: ${sheetName}\n${csv}`);
  }

  return texts.join("\n\n");
}

// URL Content Fetcher
export async function parseURL(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (compatible; SmrijaalBot/1.0; +https://smrijaal-ai.vercel.app)",
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch URL: ${response.statusText}`);
  }

  const html = await response.text();

  // Basic HTML to text extraction (strip tags, decode entities)
  const text = html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<nav[^>]*>[\s\S]*?<\/nav>/gi, "")
    .replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, "")
    .replace(/<header[^>]*>[\s\S]*?<\/header>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

  return text;
}

// YouTube Transcript Parser
export async function parseYouTube(url: string): Promise<string> {
  try {
    const { YoutubeTranscript } = await import("youtube-transcript");

    // Extract video ID from URL
    const videoId = extractYouTubeVideoId(url);
    if (!videoId) throw new Error("Invalid YouTube URL");

    const transcriptItems = await YoutubeTranscript.fetchTranscript(videoId);
    return transcriptItems.map((item) => item.text).join(" ");
  } catch (error) {
    // Fallback: describe via Gemini if transcript unavailable
    return `[YouTube video: ${url} - transcript unavailable. Manual review recommended.]`;
  }
}

function extractYouTubeVideoId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

// Image Parser (uses Gemini Vision)
export async function parseImage(
  buffer: Buffer,
  mimeType: string
): Promise<string> {
  const base64 = buffer.toString("base64");
  const apiKey = process.env.GEMINI_API_KEY!;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: base64,
                },
              },
              {
                text: "Describe this image in detail. Extract all text, data, charts, diagrams, and meaningful information visible in the image. Be thorough and precise.",
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 4096,
        },
      }),
    }
  );

  if (!response.ok) throw new Error(`Vision API error: ${response.statusText}`);
  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || "[Image could not be parsed]";
}

// Audio Parser (uses Gemini audio input)
export async function parseAudio(
  buffer: Buffer,
  mimeType: string
): Promise<string> {
  const base64 = buffer.toString("base64");
  const apiKey = process.env.GEMINI_API_KEY!;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: base64,
                },
              },
              {
                text: "Transcribe this audio completely. Then summarize the key points, facts, and important information discussed.",
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 8192,
        },
      }),
    }
  );

  if (!response.ok) throw new Error(`Audio API error: ${response.statusText}`);
  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text || "[Audio could not be parsed]";
}

// ============================================================
// Unified Parser Dispatcher
// ============================================================
export type ParseableType =
  | "pdf"
  | "docx"
  | "xlsx"
  | "url"
  | "youtube"
  | "image"
  | "audio"
  | "video"
  | "text";

export function detectFileType(
  filename: string,
  mimeType?: string
): ParseableType {
  const ext = filename.toLowerCase().split(".").pop();
  const mime = mimeType?.toLowerCase() || "";

  if (ext === "pdf" || mime.includes("pdf")) return "pdf";
  if (ext === "docx" || mime.includes("wordprocessingml")) return "docx";
  if (ext === "xlsx" || ext === "xls" || mime.includes("spreadsheetml"))
    return "xlsx";
  if (mime.includes("image/") || ["png", "jpg", "jpeg", "gif", "webp"].includes(ext || ""))
    return "image";
  if (mime.includes("audio/") || ["mp3", "wav", "ogg", "m4a"].includes(ext || ""))
    return "audio";
  if (mime.includes("video/") || ["mp4", "webm", "avi", "mov"].includes(ext || ""))
    return "video";
  return "text";
}

export function isYouTubeUrl(url: string): boolean {
  return /(?:youtube\.com|youtu\.be)/.test(url);
}

export async function parseContent(
  input: { buffer?: Buffer; url?: string; text?: string },
  type: ParseableType,
  mimeType?: string
): Promise<string> {
  switch (type) {
    case "pdf":
      if (!input.buffer) throw new Error("Buffer required for PDF");
      return parsePDF(input.buffer);
    case "docx":
      if (!input.buffer) throw new Error("Buffer required for DOCX");
      return parseDOCX(input.buffer);
    case "xlsx":
      if (!input.buffer) throw new Error("Buffer required for XLSX");
      return parseXLSX(input.buffer);
    case "url":
      if (!input.url) throw new Error("URL required");
      return parseURL(input.url);
    case "youtube":
      if (!input.url) throw new Error("URL required for YouTube");
      return parseYouTube(input.url);
    case "image":
      if (!input.buffer) throw new Error("Buffer required for image");
      return parseImage(input.buffer, mimeType || "image/png");
    case "audio":
      if (!input.buffer) throw new Error("Buffer required for audio");
      return parseAudio(input.buffer, mimeType || "audio/mpeg");
    case "video":
      if (!input.buffer) throw new Error("Buffer required for video");
      return parseAudio(input.buffer, mimeType || "video/mp4"); // Gemini handles video same as audio
    case "text":
      return input.text || "";
    default:
      throw new Error(`Unsupported type: ${type}`);
  }
}
