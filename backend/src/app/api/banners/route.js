import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/database';
import Banner from '@/lib/models/Banner';
import { getAdminSession } from '@/lib/auth';

export async function GET(req) {
  try {
    await connectToDatabase();
    const { searchParams } = new URL(req.url);
    const active = searchParams.get('active');

    const filter = {};
    if (active === 'true') filter.isActive = true;

    const banners = await Banner.find(filter).sort({ displayOrder: 1, createdAt: -1 });
    return NextResponse.json({ success: true, data: banners });
  } catch (error) {
    return NextResponse.json({ success: false, message: 'Lỗi máy chủ' }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, message: 'Không có quyền truy cập' }, { status: 401 });
    }

    await connectToDatabase();
    const body = await req.json();

    const normalizedImages = Array.isArray(body.images)
      ? body.images.map((img) => String(img || '').trim()).filter(Boolean)
      : [];

    if (Array.isArray(body.images) && normalizedImages.length !== 4) {
      return NextResponse.json(
        { success: false, message: 'Mỗi danh mục banner bắt buộc phải có đủ 4 ảnh' },
        { status: 400 }
      );
    }

    const desktopImage = body.desktopImage || normalizedImages[3] || normalizedImages[0] || '';

    if (!body.title || !desktopImage) {
      return NextResponse.json({ success: false, message: 'Tiêu đề và Ảnh banner là bắt buộc' }, { status: 400 });
    }

    const banner = await Banner.create({
      title: body.title,
      description: body.description || '',
      desktopImage,
      mobileImage: body.mobileImage || desktopImage,
      images: normalizedImages.length === 4 ? normalizedImages : [],
      ctaText: body.ctaText || 'Khám Phá Ngay',
      ctaLink: body.ctaLink || '/products',
      displayOrder: body.displayOrder || 0,
      isActive: body.isActive !== undefined ? body.isActive : true,
    });

    return NextResponse.json({ success: true, message: 'Tạo Hero Banner thành công', data: banner }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, message: 'Lỗi máy chủ' }, { status: 500 });
  }
}
