import fs from 'fs';
import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import connectToDatabase from '@/lib/database';
import Upload from '@/lib/models/Upload';

export const MAX_MONGO_FILE_BYTES = 15 * 1024 * 1024;

const MIME_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
};

/**
 * Resolve the backend public/uploads directory regardless of whether the process starts in repo root or backend/.
 */
export function resolveUploadsDir() {
  const cwd = process.cwd();
  const directDir = path.join(cwd, 'public', 'uploads');
  const nestedBackendDir = path.join(cwd, 'backend', 'public', 'uploads');

  if (path.basename(cwd) === 'backend' || fs.existsSync(directDir) || !fs.existsSync(path.join(cwd, 'backend'))) {
    return directDir;
  }

  return nestedBackendDir;
}

export function getContentType(filename, fallbackType = 'application/octet-stream') {
  const ext = path.extname(filename || '').toLowerCase();
  return MIME_TYPES[ext] || fallbackType || 'application/octet-stream';
}

/**
 * Safely extract a single filename and reject path traversal attempts.
 */
export function sanitizeUploadFilename(rawSegments) {
  const segments = Array.isArray(rawSegments) ? rawSegments : [rawSegments];
  if (segments.length !== 1) return null;

  let decoded;
  try {
    decoded = decodeURIComponent(segments[0] || '');
  } catch {
    return null;
  }

  if (!decoded || decoded.includes('..') || decoded.includes('/') || decoded.includes('\\')) {
    return null;
  }

  const base = path.basename(decoded);
  return base && base === decoded ? base : null;
}

/**
 * Save an uploaded buffer to disk and upsert it into MongoDB so files survive restarts and work across machines.
 */
export async function saveUpload(filename, buffer, mimeType) {
  const uploadsDir = resolveUploadsDir();
  const filePath = path.join(uploadsDir, filename);
  const contentType = getContentType(filename, mimeType);
  let syncedToMongo = false;

  if (buffer.length <= MAX_MONGO_FILE_BYTES) {
    await connectToDatabase();
    await Upload.findOneAndUpdate(
      { filename },
      {
        filename,
        contentType,
        size: buffer.length,
        data: buffer,
      },
      { upsert: true, new: true }
    );
    syncedToMongo = true;
  }

  // Best-effort local disk cache (Vercel serverless filesystem is read-only)
  try {
    await mkdir(uploadsDir, { recursive: true });
    await writeFile(filePath, buffer);
  } catch (diskErr) {
    if (!syncedToMongo) {
      throw diskErr;
    }
    console.warn('Could not write upload to local disk (saved in MongoDB):', diskErr?.message || diskErr);
  }

  return { filePath, contentType, syncedToMongo };
}

/**
 * Read an uploaded file from local disk first, falling back to MongoDB and caching back to disk.
 */
export async function loadUpload(filename) {
  const uploadsDir = resolveUploadsDir();
  const filePath = path.join(uploadsDir, filename);

  try {
    const buffer = await readFile(filePath);
    return {
      buffer,
      contentType: getContentType(filename),
      source: 'disk',
    };
  } catch (err) {
    if (err?.code !== 'ENOENT') {
      throw err;
    }
  }

  await connectToDatabase();
  const doc = await Upload.findOne({ filename }).lean();
  if (!doc || !doc.data) {
    return null;
  }

  const buffer = Buffer.isBuffer(doc.data)
    ? doc.data
    : Buffer.isBuffer(doc.data.buffer)
      ? doc.data.buffer.subarray(0, doc.data.position ?? doc.data.buffer.length)
      : Buffer.from(doc.data.buffer || doc.data);

  // Best-effort local disk cache so subsequent requests avoid MongoDB round-trips
  try {
    await mkdir(uploadsDir, { recursive: true });
    await writeFile(filePath, buffer);
  } catch (cacheErr) {
    console.warn('Could not cache upload back to disk:', cacheErr?.message || cacheErr);
  }

  return {
    buffer,
    contentType: doc.contentType || getContentType(filename),
    source: 'mongo',
  };
}
