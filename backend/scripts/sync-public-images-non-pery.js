const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env.local') });
const mongoose = require('mongoose');
const { listUploadFiles, resolveColorImages } = require('./lib/product-upload-images');

const FRONTEND_PUBLIC_DIR = path.resolve(__dirname, '..', '..', 'frontend', 'public');

const NON_PERY_PUBLIC_IMAGES = {
  'nike-air-zoom-pegasus-40': '/Nike Air Zoom Pegasus 40.png',
  'nike-metcon-9-training': '/Nike Metcon 9 Training.png',
  'nike-jordan-stay-loyal-2': '/Nike Jordan Stay Loyal 2.png',
  'nike-revolution-6-next-nature': '/Nike Revolution 6 Next Nature.png',
  'adidas-ultraboost-light': '/Adidas Ultraboost Light.png',
  'adidas-dropset-2-trainer': '/Adidas Dropset 2 Trainer.png',
  'adidas-forum-low-classic': '/Adidas Forum Low Classic.png',
  'adidas-ownthegame-2-0': '/Adidas OwnTheGame 2.0.png',
  'puma-deviate-nitro-2': '/Puma Deviate Nitro 2.png',
  'puma-fuse-2-0-gym': '/Puma Fuse 2.0 Gym.png',
  'puma-rebound-v6-high': '/Puma Rebound V6 High.png',
  'new-balance-fresh-foam-x-1080v12': '/New Balance Fresh Foam X 1080v12.png',
  'new-balance-574-core-classic': '/New Balance 574 Core Classic.png',
  'new-balance-minimus-tr': '/New Balance Minimus TR.png',
};

function verifyPublicFilesExist() {
  const missing = [];
  for (const [slug, urlPath] of Object.entries(NON_PERY_PUBLIC_IMAGES)) {
    const filePath = path.join(FRONTEND_PUBLIC_DIR, urlPath.replace(/^\//, ''));
    if (!fs.existsSync(filePath)) {
      missing.push(`${slug} -> ${filePath}`);
    }
  }
  if (missing.length > 0) {
    throw new Error(`Missing frontend/public image files:\n${missing.join('\n')}`);
  }
}

async function syncNonPeryProductsInDb(conn, label, uploadFiles) {
  const col = conn.db.collection('products');
  const slugs = Object.keys(NON_PERY_PUBLIC_IMAGES);
  const products = await col.find({ slug: { $in: slugs } }).toArray();
  let updated = 0;

  for (const product of products) {
    if (String(product.slug || '').startsWith('pery-')) continue;

    const publicPng = NON_PERY_PUBLIC_IMAGES[product.slug];
    if (!publicPng) continue;

    const colorPrimaryMap = new Map();
    colorPrimaryMap.set('Đen Navy', publicPng);

    const updatedVariants = (product.variants || []).map((variant) => {
      // Màu đen (Đen Navy): chỉ dùng ảnh PNG trong suốt từ frontend/public, bỏ hết ảnh AI/cũ màu đen
      if (variant.color === 'Đen Navy') {
        return {
          ...variant,
          image: publicPng,
          images: [publicPng],
        };
      }

      // Các màu còn lại (Cam Pery, Trắng Xám, Xanh Cobalt, Đỏ Ruby): chỉ giữ ảnh đúng thương hiệu (urls[0]), bỏ các ảnh mẫu chung không logo
      const urls = resolveColorImages(product.slug, variant.color, uploadFiles);
      if (urls.length === 0) return variant;

      const primaryUrl = urls[0];
      if (!colorPrimaryMap.has(variant.color)) {
        colorPrimaryMap.set(variant.color, primaryUrl);
      }

      return {
        ...variant,
        image: primaryUrl,
        images: [primaryUrl],
      };
    });

    const nextImages = Array.from(colorPrimaryMap.values());

    await col.updateOne(
      { _id: product._id },
      {
        $set: {
          images: nextImages,
          variants: updatedVariants,
          updatedAt: new Date(),
        },
      }
    );
    updated++;
    console.log(`[${label}] Synced ${product.slug} -> Đen Navy=${publicPng} + ${nextImages.length - 1} other colors`);
  }

  console.log(`[${label}] Done: updated ${updated}/${slugs.length} non-Pery products`);
}

async function main() {
  verifyPublicFilesExist();
  const uploadFiles = listUploadFiles();

  const atlasUri = process.env.MONGODB_URI;
  if (!atlasUri) {
    throw new Error('MONGODB_URI is required in backend/.env.local');
  }

  const atlasConn = await mongoose
    .createConnection(atlasUri, { dbName: 'pery_sport', serverSelectionTimeoutMS: 10000 })
    .asPromise();
  try {
    await syncNonPeryProductsInDb(atlasConn, 'Atlas', uploadFiles);
  } finally {
    await atlasConn.close();
  }

  const localUri = process.env.LOCAL_MONGODB_URI || 'mongodb://127.0.0.1:27017/pery_sport';
  if (localUri !== atlasUri) {
    try {
      const localConn = await mongoose
        .createConnection(localUri, { dbName: 'pery_sport', serverSelectionTimeoutMS: 1500 })
        .asPromise();
      try {
        await syncNonPeryProductsInDb(localConn, 'Local', uploadFiles);
      } finally {
        await localConn.close();
      }
    } catch (err) {
      console.log(`[Local] Skipped (${err.message})`);
    }
  }
}

main().catch((err) => {
  console.error('Sync non-Pery public images failed:', err);
  process.exit(1);
});
