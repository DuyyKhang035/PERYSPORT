const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env.local') });
const mongoose = require('mongoose');

async function syncUploads(atlasDb, localDb) {
  const atlasCol = atlasDb.collection('uploads');
  const localCol = localDb.collection('uploads');
  await localCol.createIndex({ filename: 1 }, { unique: true });

  const atlasMeta = await atlasCol.find({}, { projection: { filename: 1, size: 1 } }).toArray();
  const localMeta = await localCol.find({}, { projection: { filename: 1, size: 1 } }).toArray();
  const localMap = new Map(localMeta.map((d) => [d.filename, d.size]));
  const atlasSet = new Set(atlasMeta.map((d) => d.filename));

  let upserted = 0;
  let unchanged = 0;
  for (const item of atlasMeta) {
    if (localMap.get(item.filename) === item.size) {
      unchanged++;
      continue;
    }
    const fullDoc = await atlasCol.findOne({ filename: item.filename });
    if (!fullDoc) continue;
    await localCol.replaceOne({ filename: item.filename }, fullDoc, { upsert: true });
    upserted++;
  }

  let removed = 0;
  for (const item of localMeta) {
    if (!atlasSet.has(item.filename)) {
      await localCol.deleteOne({ filename: item.filename });
      removed++;
    }
  }

  console.log(`uploads: upserted=${upserted}, unchanged=${unchanged}, removed=${removed}, totalLocal=${await localCol.countDocuments()}`);
}

async function syncAtlasToLocal() {
  const atlasUri = process.env.MONGODB_URI;
  const localUri = process.env.LOCAL_MONGODB_URI || 'mongodb://127.0.0.1:27017/pery_sport';

  if (!atlasUri) {
    throw new Error('MONGODB_URI is required in backend/.env.local');
  }

  console.log('Connecting to MongoDB Atlas...');
  const atlasConn = await mongoose
    .createConnection(atlasUri, { dbName: 'pery_sport', serverSelectionTimeoutMS: 10000 })
    .asPromise();

  console.log('Connecting to Local MongoDB...');
  const localConn = await mongoose
    .createConnection(localUri, { dbName: 'pery_sport', serverSelectionTimeoutMS: 5000 })
    .asPromise();

  try {
    const atlasCollections = (await atlasConn.db.listCollections().toArray())
      .map((c) => c.name)
      .sort();
    console.log('Atlas collections:', atlasCollections);

    for (const colName of atlasCollections) {
      if (colName === 'uploads') {
        await syncUploads(atlasConn.db, localConn.db);
        continue;
      }

      const atlasCol = atlasConn.db.collection(colName);
      const localCol = localConn.db.collection(colName);
      const docs = await atlasCol.find({}).toArray();

      await localCol.deleteMany({});
      if (docs.length > 0) {
        await localCol.insertMany(docs);
      }
      console.log(`${colName}: synced ${docs.length} document(s) Atlas -> Local`);
    }

    console.log('\n--- Verification (Atlas vs Local) ---');
    for (const colName of atlasCollections) {
      const aCount = await atlasConn.db.collection(colName).countDocuments();
      const lCount = await localConn.db.collection(colName).countDocuments();
      console.log(`  ${colName}: Atlas=${aCount}, Local=${lCount}`);
    }
  } finally {
    await atlasConn.close();
    await localConn.close();
  }
}

syncAtlasToLocal().catch((err) => {
  console.error('Atlas -> Local sync failed:', err);
  process.exit(1);
});
