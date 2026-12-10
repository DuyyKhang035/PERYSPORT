const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env.local') });
const fs = require('fs');
const fsp = require('fs/promises');
const mongoose = require('mongoose');

const MAX_MONGO_FILE_BYTES = 15 * 1024 * 1024;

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

function getContentType(filename) {
  const ext = path.extname(filename || '').toLowerCase();
  return MIME_TYPES[ext] || 'application/octet-stream';
}

function toBuffer(raw) {
  if (Buffer.isBuffer(raw)) return raw;
  if (raw && Buffer.isBuffer(raw.buffer)) {
    return raw.buffer.subarray(0, raw.position ?? raw.buffer.length);
  }
  return Buffer.from(raw);
}

async function syncTarget(conn, label, uploadsDir, diskFiles) {
  const col = conn.db.collection('uploads');
  await col.createIndex({ filename: 1 }, { unique: true });

  const existingDocs = await col
    .find({}, { projection: { filename: 1, size: 1 } })
    .toArray();
  const existingMap = new Map(existingDocs.map((d) => [d.filename, d.size]));

  let uploaded = 0;
  let skipped = 0;
  let tooLarge = 0;

  for (const filename of diskFiles) {
    const filePath = path.join(uploadsDir, filename);
    const stat = await fsp.stat(filePath);
    if (!stat.isFile()) continue;

    if (stat.size > MAX_MONGO_FILE_BYTES) {
      tooLarge++;
      console.warn(`[${label}] Skip (>15MB): ${filename}`);
      continue;
    }

    if (existingMap.get(filename) === stat.size) {
      skipped++;
      continue;
    }

    const buffer = await fsp.readFile(filePath);
    const now = new Date();
    await col.updateOne(
      { filename },
      {
        $set: {
          filename,
          contentType: getContentType(filename),
          size: buffer.length,
          data: buffer,
          updatedAt: now,
        },
        $setOnInsert: {
          createdAt: now,
        },
      },
      { upsert: true }
    );
    uploaded++;
  }

  // Pull any MongoDB-only uploads down to local disk
  const diskSet = new Set(diskFiles);
  let downloaded = 0;
  for (const doc of existingDocs) {
    if (diskSet.has(doc.filename)) continue;
    const fullDoc = await col.findOne({ filename: doc.filename });
    if (!fullDoc?.data) continue;
    await fsp.writeFile(path.join(uploadsDir, doc.filename), toBuffer(fullDoc.data));
    diskSet.add(doc.filename);
    downloaded++;
  }

  const total = await col.countDocuments();
  console.log(
    `[${label}] Synced! uploaded=${uploaded}, unchanged=${skipped}, downloadedToDisk=${downloaded}, skippedTooLarge=${tooLarge}, totalInMongo=${total}`
  );
}

async function main() {
  const uploadsDir = path.resolve(__dirname, '..', 'public', 'uploads');
  await fsp.mkdir(uploadsDir, { recursive: true });
  const diskFiles = (await fsp.readdir(uploadsDir)).filter((name) =>
    fs.statSync(path.join(uploadsDir, name)).isFile()
  );

  console.log(`Found ${diskFiles.length} file(s) in ${uploadsDir}`);

  const atlasUri = process.env.MONGODB_URI;
  if (!atlasUri) {
    throw new Error('MONGODB_URI is required in backend/.env.local');
  }

  const atlasConn = await mongoose
    .createConnection(atlasUri, { dbName: 'pery_sport', serverSelectionTimeoutMS: 10000 })
    .asPromise();
  try {
    await syncTarget(atlasConn, 'Atlas', uploadsDir, diskFiles);
  } finally {
    await atlasConn.close();
  }

  // Also sync local MongoDB if running (best-effort)
  const localUri = process.env.LOCAL_MONGODB_URI || 'mongodb://127.0.0.1:27017/pery_sport';
  if (localUri !== atlasUri) {
    try {
      const localConn = await mongoose
        .createConnection(localUri, { dbName: 'pery_sport', serverSelectionTimeoutMS: 1500 })
        .asPromise();
      try {
        const currentDiskFiles = (await fsp.readdir(uploadsDir)).filter((name) =>
          fs.statSync(path.join(uploadsDir, name)).isFile()
        );
        await syncTarget(localConn, 'Local', uploadsDir, currentDiskFiles);
      } finally {
        await localConn.close();
      }
    } catch (err) {
      console.log(`[Local] Skipped (${err.message})`);
    }
  }
}

main().catch((err) => {
  console.error('Sync uploads failed:', err);
  process.exit(1);
});
