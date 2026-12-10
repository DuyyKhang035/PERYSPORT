import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { saveUpload } from '@/lib/uploads';

export async function POST(req) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, message: 'Không có quyền truy cập' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file');

    if (!file) {
      return NextResponse.json({ success: false, message: 'Không tìm thấy file tải lên' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const filename = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
    const { syncedToMongo } = await saveUpload(filename, buffer, file.type);
    const url = `/uploads/${filename}`;

    return NextResponse.json({
      success: true,
      url,
      syncedToMongo,
      message: 'Tải ảnh lên thành công',
    });
  } catch (error) {
    console.error('Upload image error:', error);
    return NextResponse.json({ success: false, message: 'Lỗi tải ảnh lên' }, { status: 500 });
  }
}
