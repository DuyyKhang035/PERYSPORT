require('dotenv').config({ path: '.env.local' });
const mongoose = require('mongoose');

const uri = process.env.MONGODB_URI;

if (!uri) {
  throw new Error('MONGODB_URI is required in backend/.env.local');
}

// Bản đồ ảnh bổ sung cho 2 biến thể màu (Cam Pery & Trắng Xám) cho từng sản phẩm
const extraImagesBySlug = {
  'nike-air-zoom-pegasus-40': [
    'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80',
    'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?w=800&q=80',
  ],
  'nike-metcon-9-training': [
    'https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?w=800&q=80',
    'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?w=800&q=80',
  ],
  'nike-jordan-stay-loyal-2': [
    'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?w=800&q=80',
    'https://images.unsplash.com/photo-1579338559194-a162d19bf842?w=800&q=80',
  ],
  'nike-revolution-6-next-nature': [
    'https://images.unsplash.com/photo-1582588678413-dbf45f4823e9?w=800&q=80',
    'https://images.unsplash.com/photo-1514989940723-e8e51635b782?w=800&q=80',
  ],
  'adidas-ultraboost-light': [
    'https://images.unsplash.com/photo-1575537302964-96cd47c06b1b?w=800&q=80',
    'https://images.unsplash.com/photo-1460353581641-37baddab0fa2?w=800&q=80',
  ],
  'adidas-dropset-2-trainer': [
    'https://images.unsplash.com/photo-1603808033192-082d6919d3e1?w=800&q=80',
    'https://images.unsplash.com/photo-1587563871167-1ee9c731aefb?w=800&q=80',
  ],
  'adidas-forum-low-classic': [
    'https://images.unsplash.com/photo-1560769629-975ec94e6a86?w=800&q=80',
    'https://images.unsplash.com/photo-1588117260148-b47818741c74?w=800&q=80',
  ],
  'adidas-ownthegame-2-0': [
    'https://images.unsplash.com/photo-1552346154-21d32810aba3?w=800&q=80',
    'https://images.unsplash.com/photo-1617606002779-51d866bdd1d1?w=800&q=80',
  ],
  'puma-deviate-nitro-2': [
    'https://images.unsplash.com/photo-1515955656352-a1fa3ffcd111?w=800&q=80',
    'https://images.unsplash.com/photo-1595341888016-a392ef81b7de?w=800&q=80',
  ],
  'puma-fuse-2-0-gym': [
    'https://images.unsplash.com/photo-1511556532299-8f662fc26c06?w=800&q=80',
    'https://images.unsplash.com/photo-1562183241-b937e95585b6?w=800&q=80',
  ],
  'puma-rebound-v6-high': [
    'https://images.unsplash.com/photo-1618677831708-0e7fda3148b4?w=800&q=80',
    'https://images.unsplash.com/photo-1608231387042-66d1773070a5?w=800&q=80',
  ],
  'new-balance-fresh-foam-x-1080v12': [
    'https://images.unsplash.com/photo-1582588678413-dbf45f4823e9?w=800&q=80',
    'https://images.unsplash.com/photo-1539185441755-769473a23570?w=800&q=80',
  ],
  'new-balance-574-core-classic': [
    'https://images.unsplash.com/photo-1607522370275-f14206abe5d3?w=800&q=80',
    'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=800&q=80',
  ],
  'new-balance-minimus-tr': [
    'https://images.unsplash.com/photo-1575537302964-96cd47c06b1b?w=800&q=80',
    'https://images.unsplash.com/photo-1460353581641-37baddab0fa2?w=800&q=80',
  ],
};

const colorsConfig = [
  { name: 'Đen Navy', code: '#10243A' },
  { name: 'Cam Pery', code: '#F97316' },
  { name: 'Trắng Xám', code: '#E2E8F0' },
];

async function updateVariants() {
  console.log('Connecting to MongoDB Atlas...');
  await mongoose.connect(uri);
  console.log('Connected!');

  const productsCollection = mongoose.connection.collection('products');
  const products = await productsCollection.find({}).toArray();

  let updatedCount = 0;

  for (const product of products) {
    const slug = product.slug;
    const basePrice = product.originalPrice || product.salePrice || 1500000;
    const sizes = ['39', '40', '41', '42', '43'];

    let imgColor1 = product.images?.[0] || 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80';
    let imgColor2 = '';
    let imgColor3 = '';

    if (extraImagesBySlug[slug]) {
      imgColor2 = extraImagesBySlug[slug][0];
      imgColor3 = extraImagesBySlug[slug][1];
    } else if (product.images && product.images.length >= 3) {
      imgColor1 = product.images[0];
      imgColor2 = product.images[1];
      imgColor3 = product.images[2];
    } else {
      imgColor2 = 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?w=800&q=80';
      imgColor3 = 'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?w=800&q=80';
    }

    const allImages = [imgColor1, imgColor2, imgColor3];
    const newVariants = [];

    for (const c of colorsConfig) {
      for (const s of sizes) {
        // Tìm variant cũ nếu có để giữ stock
        const oldVar = product.variants?.find(v => v.color === c.name && String(v.size) === String(s));
        const stock = oldVar ? oldVar.stock : (Math.floor(Math.random() * 20) + 10);
        const skuPrefix = slug.toUpperCase().substring(0, 8).replace(/[^A-Z0-9]/g, '');
        const skuCode = `${skuPrefix}-${c.name.substring(0, 2).toUpperCase()}-${s}`;

        newVariants.push({
          color: c.name,
          colorCode: c.code,
          size: s,
          sku: skuCode,
          price: product.salePrice || basePrice,
          originalPrice: product.originalPrice || Math.round(basePrice * 1.15),
          stock: stock > 0 ? stock : 15,
          image: '',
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

    console.log(`✔ Updated "${product.name}" (${slug}) with 3 color variants & ${allImages.length} images.`);
    updatedCount++;
  }

  console.log(`\n🎉 Successfully updated ${updatedCount} products in MongoDB!`);
  await mongoose.disconnect();
}

updateVariants().catch(err => {
  console.error('Error updating variants:', err);
  process.exit(1);
});
