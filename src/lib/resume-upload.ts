export const MAX_RESUME_BYTES = 10 * 1024 * 1024;

export function getResumeUploadError(fileName: string, fileSize: number): string | null {
  if (!fileName.trim() || !Number.isFinite(fileSize) || fileSize <= 0) {
    return "Choose a PDF resume to continue.";
  }

  if (!fileName.toLowerCase().endsWith(".pdf")) {
    return "Upload a PDF file.";
  }

  if (fileSize > MAX_RESUME_BYTES) {
    return "Your PDF must be 10 MB or smaller.";
  }

  return null;
}