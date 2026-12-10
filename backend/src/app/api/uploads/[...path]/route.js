import { NextResponse } from 'next/server';
import { loadUpload, sanitizeUploadFilename } from '@/lib/uploads';

export async function GET(_req, { params }) {
  try {
    const { path: pathSegments } = await params;
    const filename = sanitizeUploadFilename(pathSegments);

    if (!filename) {
      return NextResponse.json({ success: false, message: 'Đường dẫn ảnh không hợp lệ' }, { status: 400 });
    }

    const file = await loadUpload(filename);
    if (!file) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy ảnh' }, { status: 404 });
    }

    return new NextResponse(file.buffer, {
      status: 200,
      headers: {
        'Content-Type': file.contentType,
        'Content-Length': String(file.buffer.length),
        'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
        'X-Upload-Source': file.source,
      },
    });
  } catch (error) {
    console.error('Serve upload error:', error);
    return NextResponse.json({ success: false, message: 'Lỗi đọc ảnh' }, { status: 500 });
  }
}
