import type { APIRoute } from 'astro';
import { writeFile, mkdir, readdir, unlink, stat } from 'fs/promises';
import path from 'path';

const UPLOAD_DIR = path.resolve(process.cwd(), 'public/uploads');
const ADMIN_PASSWORD = 'nous123';

export const GET: APIRoute = async ({ request }) => {
  try {
    const url = new URL(request.url);
    const password = url.searchParams.get('password');
    if (password !== ADMIN_PASSWORD) {
      return new Response(JSON.stringify({ error: '密码错误' }), { status: 401 });
    }

    await mkdir(UPLOAD_DIR, { recursive: true });
    const files = await readdir(UPLOAD_DIR);
    const details = await Promise.all(
      files.map(async (f) => {
        const s = await stat(path.join(UPLOAD_DIR, f));
        return {
          name: f,
          size: s.size,
          sizeFormatted: formatSize(s.size),
          modified: s.mtime.toISOString(),
          url: `/uploads/${f}`,
        };
      })
    );
    details.sort((a, b) => new Date(b.modified).getTime() - new Date(a.modified).getTime());
    return new Response(JSON.stringify(details), { status: 200 });
  } catch (err) {
    console.error('List files error:', err);
    return new Response(JSON.stringify({ error: '获取失败' }), { status: 500 });
  }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const password = formData.get('password') as string | null;

    if (password !== ADMIN_PASSWORD) {
      return new Response(JSON.stringify({ error: '密码错误' }), { status: 401 });
    }

    if (!file) {
      return new Response(JSON.stringify({ error: 'No file uploaded' }), { status: 400 });
    }

    const ext = path.extname(file.name) || '.bin';
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
    await mkdir(UPLOAD_DIR, { recursive: true });
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(path.join(UPLOAD_DIR, filename), buffer);

    const url = `/uploads/${filename}`;
    return new Response(JSON.stringify({ url, name: filename }), { status: 200 });
  } catch (err) {
    console.error('Upload error:', err);
    return new Response(JSON.stringify({ error: 'Upload failed' }), { status: 500 });
  }
};

export const DELETE: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const { name, password } = body;

    if (password !== ADMIN_PASSWORD) {
      return new Response(JSON.stringify({ error: '密码错误' }), { status: 401 });
    }

    if (!name) {
      return new Response(JSON.stringify({ error: '缺少文件名' }), { status: 400 });
    }

    const filePath = path.join(UPLOAD_DIR, name);
    await unlink(filePath);
    return new Response(JSON.stringify({ success: true }), { status: 200 });
  } catch (err) {
    console.error('Delete file error:', err);
    return new Response(JSON.stringify({ error: '删除失败' }), { status: 500 });
  }
};

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
