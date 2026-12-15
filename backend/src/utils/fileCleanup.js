const fs = require("fs");
const path = require("path");

const UPLOADS_DIR = path.resolve(__dirname, "../../uploads");

/**
 * Safely delete a locally uploaded file (/uploads/<filename>) when it is replaced.
 * Ignores external URLs, identical URLs, or missing files, and guards against path traversal.
 */
function deleteUploadedFileIfChanged(oldUrl, newUrl) {
  if (!oldUrl || typeof oldUrl !== "string") return false;
  if (newUrl && oldUrl === newUrl) return false;

  const marker = "/uploads/";
  const idx = oldUrl.indexOf(marker);
  if (idx === -1) return false;

  const relPath = oldUrl.slice(idx + marker.length).split("?")[0];
  if (!relPath) return false;

  const resolved = path.resolve(UPLOADS_DIR, relPath);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return false;

  try {
    if (fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
      return true;
    }
  } catch (err) {
    console.warn("Old upload cleanup warning:", err.message);
  }
  return false;
}

module.exports = { deleteUploadedFileIfChanged };

