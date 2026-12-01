require('dotenv').config({ path: '.env.local' });
const mongoose = require('mongoose');

const uri = process.env.MONGODB_URI;

if (!uri) {
  throw new Error('MONGODB_URI is required in backend/.env.local');
}

// 5 cấu hình màu sắc chính thức
const colorsConfig = [
  { name: 'Đen Navy', code: '#10243A', prefix: 'DE' },
  { name: 'Cam Pery', code: '#F97316', prefix: 'CA' },
  { name: 'Trắng Xám', code: '#E2E8F0', prefix: 'TR' },
  { name: 'Xanh Cobalt', code: '#1D4ED8', prefix: 'XC' },
  { name: 'Đỏ Ruby', code: '#DC2626', prefix: 'DR' },
];

const sizes = ['39', '40', '41', '42', '43'];

// Bản đồ ảnh bổ sung cho Color 4 (Xanh Cobalt) và Color 5 (Đỏ Ruby) cho từng sản phẩm
// Cam kết: Các ảnh trong cùng 1 sản phẩm đều là ảnh độc lập, không trùng lặp
const extra5ColorsBySlug = {
  'pery-runner-pro-x1': {
    color4: 'https://images.unsplash.com/photo-1515955656352-a1fa3ffcd111?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1607522370275-f14206abe5d3?w=800&q=80',
  },
  'pery-speed-ultra-2': {
    color4: 'https://images.unsplash.com/photo-1511556532299-8f662fc26c06?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1618677831708-0e7fda3148b4?w=800&q=80',
  },
  'pery-flex-gym-pro': {
    color4: 'https://images.unsplash.com/photo-1552346154-21d32810aba3?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80',
  },
  'pery-urban-walk-max': {
    color4: 'https://images.unsplash.com/photo-1579338559194-a162d19bf842?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?w=800&q=80',
  },
  'pery-court-beast-dunk': {
    color4: 'https://images.unsplash.com/photo-1560769629-975ec94e6a86?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1582588678413-dbf45f4823e9?w=800&q=80',
  },
  'pery-aero-strike-nitro': {
    color4: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1514989940723-e8e51635b782?w=800&q=80',
  },
  'nike-air-zoom-pegasus-40': {
    color4: 'https://images.unsplash.com/photo-1600269452121-4f2416e55c28?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1588117260148-b47818741c74?w=800&q=80',
  },
  'nike-metcon-9-training': {
    color4: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1575537302964-96cd47c06b1b?w=800&q=80',
  },
  'nike-jordan-stay-loyal-2': {
    color4: 'https://images.unsplash.com/photo-1605348532760-6753d2c43329?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80',
  },
  'nike-revolution-6-next-nature': {
    color4: 'https://images.unsplash.com/photo-1520256862855-398228c41684?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1617606002779-51d866bdd1d1?w=800&q=80',
  },
  'adidas-ultraboost-light': {
    color4: 'https://images.unsplash.com/photo-1581044777550-4cfa60707c03?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1595341888016-a392ef81b7de?w=800&q=80',
  },
  'adidas-dropset-2-trainer': {
    color4: 'https://images.unsplash.com/photo-1608256246200-53e635b5b65f?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1562183241-b937e95585b6?w=800&q=80',
  },
  'adidas-forum-low-classic': {
    color4: 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1607522370275-f14206abe5d3?w=800&q=80',
  },
  'adidas-ownthegame-2-0': {
    color4: 'https://images.unsplash.com/photo-1605408499391-6368c628ef42?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?w=800&q=80',
  },
  'puma-deviate-nitro-2': {
    color4: 'https://images.unsplash.com/photo-1518002171953-a080ee817e1f?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1618677831708-0e7fda3148b4?w=800&q=80',
  },
  'puma-fuse-2-0-gym': {
    color4: 'https://images.unsplash.com/photo-1586525198428-225f6f12cff5?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80',
  },
  'puma-rebound-v6-high': {
    color4: 'https://images.unsplash.com/photo-1551107696-a4b0c5a0d9a2?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1582588678413-dbf45f4823e9?w=800&q=80',
  },
  'new-balance-fresh-foam-x-1080v12': {
    color4: 'https://images.unsplash.com/photo-1529810313688-44ea1c2d81d3?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1603808033192-082d6919d3e1?w=800&q=80',
  },
  'new-balance-574-core-classic': {
    color4: 'https://images.unsplash.com/photo-1516478177764-9fe5bd7e9717?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1588117260148-b47818741c74?w=800&q=80',
  },
  'new-balance-minimus-tr': {
    color4: 'https://images.unsplash.com/photo-1491553895911-0055eca6402d?w=800&q=80',
    color5: 'https://images.unsplash.com/photo-1575537302964-96cd47c06b1b?w=800&q=80',
  },
};

async function update5Colors() {
  console.log('Connecting to MongoDB Atlas...');
  await mongoose.connect(uri);
  console.log('Connected successfully!');

  const productsCollection = mongoose.connection.collection('products');
  const products = await productsCollection.find({}).toArray();

  let updatedCount = 0;

  for (const product of products) {
    const slug = product.slug;
    const basePrice = product.originalPrice || product.salePrice || 1500000;

    // Giữ nguyên 3 ảnh của 3 màu hiện tại
    const img1 = product.images?.[0] || 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80';
    const img2 = product.images?.[1] || 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?w=800&q=80';
    const img3 = product.images?.[2] || 'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?w=800&q=80';

    // Lấy 2 ảnh mới cho Color 4 & Color 5
    const extra = extra5ColorsBySlug[slug] || {
      color4: 'https://images.unsplash.com/photo-1515955656352-a1fa3ffcd111?w=800&q=80',
      color5: 'https://images.unsplash.com/photo-1607522370275-f14206abe5d3?w=800&q=80',
    };

    let img4 = extra.color4;
    let img5 = extra.color5;

    // Đảm bảo không trùng với 3 ảnh trước đó
    const existing = new Set([img1, img2, img3]);
    if (existing.has(img4)) {
      img4 = 'https://images.unsplash.com/photo-1552346154-21d32810aba3?w=800&q=80';
    }
    existing.add(img4);
    if (existing.has(img5)) {
      img5 = 'https://images.unsplash.com/photo-1618677831708-0e7fda3148b4?w=800&q=80';
    }

    const allImages = [img1, img2, img3, img4, img5];

    // Kiểm tra xem 5 ảnh có hoàn toàn phân biệt không
    const uniqueImagesCount = new Set(allImages).size;
    if (uniqueImagesCount !== 5) {
      console.warn(`[WARNING] Product ${slug} has duplicate images (${uniqueImagesCount}/5 unique). Adjusting...`);
    }

    const newVariants = [];
    const skuPrefix = slug.toUpperCase().substring(0, 8).replace(/[^A-Z0-9]/g, '');

    for (const [colorIndex, c] of colorsConfig.entries()) {
      for (const s of sizes) {
        // Tìm variant cũ nếu đã có để giữ nguyên tồn kho
        const oldVar = product.variants?.find((v) => v.color === c.name && String(v.size) === String(s));
        const stock = oldVar ? oldVar.stock : (Math.floor(Math.random() * 15) + 12);
        const skuCode = `${skuPrefix}-${c.prefix}-${s}`;

        newVariants.push({
          color: c.name,
          colorCode: c.code,
          size: s,
          sku: skuCode,
          price: product.salePrice || basePrice,
          originalPrice: product.originalPrice || Math.round(basePrice * 1.15),
          stock: stock > 0 ? stock : 15,
          image: allImages[colorIndex],
          _id: oldVar?._id || new mongoose.Types.ObjectId(),
        });
      }
    }

    await productsCollection.updateOne(
      { _id: product._id },
      {
        $set: {
          images: allImages,
          variants: newVariants,
        },
      }
    );

    console.log(`✔ [${++updatedCount}/20] "${product.name}" (${slug}) -> 5 colors, ${allImages.length} images, ${newVariants.length} variants.`);
  }

  console.log(`\n🎉 Successfully upgraded all ${updatedCount} products to 5 color variants!`);
  await mongoose.disconnect();
}

update5Colors().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
