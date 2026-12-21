import mongoose from 'mongoose';

let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null, memoryServer: null };
}

async function connectToDatabase() {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      dbName: 'pery_sport',
      serverSelectionTimeoutMS: 10000,
    };

    const targetUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/pery_sport';

    cached.promise = (async () => {
      try {
        const conn = await mongoose.connect(targetUri, opts);
        console.log('Connected to MongoDB Atlas at:', targetUri.replace(/:([^@]+)@/, ':****@'));
        return conn;
      } catch (err) {
        if (process.env.NODE_ENV === 'production' || process.env.VERCEL) {
          throw err;
        }
        console.warn('Target MongoDB instance unavailable. Starting MongoMemoryServer fallback...');
        const { MongoMemoryServer } = await import('mongodb-memory-server');
        if (!cached.memoryServer) {
          cached.memoryServer = await MongoMemoryServer.create({ instance: { dbName: 'pery_sport' } });
        }
        const memoryUri = cached.memoryServer.getUri();
        console.log('Connected to MongoMemoryServer at:', memoryUri);
        return await mongoose.connect(memoryUri, { bufferCommands: false });
      }
    })();
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    throw e;
  }

  return cached.conn;
}

export default connectToDatabase;
