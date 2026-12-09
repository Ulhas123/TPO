import { Hono } from "hono";
import type { HonoAppEnv } from "../types";

const uploadRoutes = new Hono<HonoAppEnv>();

function base64ToBytes(base64: string): Uint8Array {
  if (!base64) return new Uint8Array(0);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

uploadRoutes.get("/resumes/:filename", async (c) => {
  const filename = c.req.param("filename");

  // Serve bundled static sample resume directly from Workers Static Assets
  if (filename === "sample-resume.pdf") {
    return c.env.ASSETS.fetch(c.req.raw);
  }

  // Basic path-traversal safety check
  if (!/^[a-zA-Z0-9._-]+\.pdf$/.test(filename)) {
    return c.json({ error: "Invalid resume filename" }, 400);
  }

  const fileMeta = await c.env.DB
    .prepare("SELECT filename, content_type, size_bytes FROM resume_files WHERE filename = ?")
    .bind(filename)
    .first<{ filename: string; content_type: string; size_bytes: number }>();

  if (!fileMeta) {
    return c.json({ error: "Resume not found" }, 404);
  }

  const { results } = await c.env.DB
    .prepare("SELECT data_base64 FROM resume_chunks WHERE filename = ? ORDER BY chunk_index ASC")
    .bind(filename)
    .all<{ data_base64: string }>();

  const decodedChunks = results.map((r) => base64ToBytes(r.data_base64));
  const totalBytes = decodedChunks.reduce((sum, chunk) => sum + chunk.byteLength, 0);
  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of decodedChunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new Response(combined, {
    status: 200,
    headers: {
      "Content-Type": fileMeta.content_type || "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
});

export default uploadRoutes;
