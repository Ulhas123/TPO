import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { NextFunction, Request, Response } from "express";
import multer from "multer";

export const RESUMES_DIR = path.resolve(__dirname, "../../uploads/resumes");
export const MAX_RESUME_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

fs.mkdirSync(RESUMES_DIR, { recursive: true });

class UploadValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UploadValidationError";
  }
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(RESUMES_DIR, { recursive: true });
    cb(null, RESUMES_DIR);
  },
  filename: (req, _file, cb) => {
    const userPrefix = req.user?.userId ? req.user.userId.slice(0, 8) : "student";
    const uniqueSuffix = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
    cb(null, `${userPrefix}-${uniqueSuffix}.pdf`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_RESUME_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const isPdfExt = ext === ".pdf";
    const isPdfMime = file.mimetype === "application/pdf";

    if (!isPdfExt || !isPdfMime) {
      cb(new UploadValidationError("Only PDF files (.pdf) are allowed"));
      return;
    }

    cb(null, true);
  },
});

export function uploadResumeMiddleware(req: Request, res: Response, next: NextFunction): void {
  upload.single("resume")(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        res.status(400).json({ error: "Resume file size must not exceed 5 MB" });
        return;
      }
      if (err.code === "LIMIT_UNEXPECTED_FILE") {
        res.status(400).json({ error: "Please upload the PDF using form field 'resume'" });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }

    if (err instanceof UploadValidationError) {
      res.status(400).json({ error: err.message });
      return;
    }

    next(err);
  });
}
