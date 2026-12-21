import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/database';
import Banner from '@/lib/models/Banner';

export async function GET(req, { params }) {
  try {
    await connectToDatabase();
    const { id, index } = await params;
    const idx = Number.parseInt(index, 10);

    if (Number.isNaN(idx) || idx < 0 || idx > 10) {
      return NextResponse.json({ success: false, message: 'Vị trí ảnh không hợp lệ' }, { status: 400 });
    }

    const banner = await Banner.findById(id).select('images desktopImage').lean();
    if (!banner) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy banner' }, { status: 404 });
    }

    const raw =
      (Array.isArray(banner.images) ? banner.images[idx] : '') ||
      (idx === 3 ? banner.desktopImage : '');

    if (!raw) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy ảnh' }, { status: 404 });
    }

    // Nếu lưu dạng Data URI (data:image/...;base64,...) thì decode trả ảnh trực tiếp từ collection banners
    const match = String(raw).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (match) {
      const contentType = match[1];
      const buffer = Buffer.from(match[2], 'base64');
      return new NextResponse(buffer, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(buffer.length),
          'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
        },
      });
    }

    // Nếu là đường dẫn URL ngoài hoặc đường dẫn tĩnh thì redirect sang URL đó
    const targetUrl = raw.startsWith('http://') || raw.startsWith('https://')
      ? raw
      : new URL(raw, req.url).toString();
    return NextResponse.redirect(targetUrl);
  } catch (error) {
    console.error('Get banner image error:', error);
    return NextResponse.json({ success: false, message: 'Lỗi máy chủ' }, { status: 500 });
  }
}
