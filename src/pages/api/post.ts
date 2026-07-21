import type { APIRoute } from 'astro';
import { writeFile, readFile, mkdir, unlink, readdir } from 'fs/promises';
import path from 'path';

const POSTS_DIR = path.resolve(process.cwd(), 'src/content/blog');
const ADMIN_PASSWORD = 'nous123';

export const GET: APIRoute = async ({ request }) => {
  try {
    const url = new URL(request.url);
    const slug = url.searchParams.get('slug');

    if (slug) {
      // Get single post content
      const filePath = path.join(POSTS_DIR, `${slug}.md`);
      const raw = await readFile(filePath, 'utf-8').catch(() => null);
      if (!raw) {
        return new Response(JSON.stringify({ error: '文章不存在' }), { status: 404 });
      }
      // Parse frontmatter and content
      const fmMatch = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
      if (!fmMatch) {
        return new Response(JSON.stringify({ error: 'Invalid format' }), { status: 500 });
      }
      const fmLines = fmMatch[1].split('\n');
      const title = fmLines.find(l => l.startsWith("title:"))?.replace(/^title:\s*'?(.*?)'?\s*$/, '$1') || '';
      const description = fmLines.find(l => l.startsWith("description:"))?.replace(/^description:\s*'?(.*?)'?\s*$/, '$1') || '';
      const date = fmLines.find(l => l.startsWith("date:"))?.replace(/^date:\s*/, '') || '';
      const content = fmMatch[2];
      return new Response(JSON.stringify({ slug, title, description, date, content }), { status: 200 });
    }

    // List all posts (no slug param)
    const files = await readdir(POSTS_DIR);
    const posts = await Promise.all(
      files.filter(f => f.endsWith('.md')).map(async (f) => {
        const slug = f.replace(/\.md$/, '');
        const raw = await readFile(path.join(POSTS_DIR, f), 'utf-8');
        const fmMatch = raw.match(/^---\n([\s\S]*?)\n---/);
        if (!fmMatch) return null;
        const fm = fmMatch[1];
        const title = fm.match(/title:\s*'?(.*?)'?\s*$/m)?.[1] || slug;
        const dateStr = fm.match(/date:\s*(.*?)\s*$/m)?.[1] || '';
        const description = fm.match(/description:\s*'?(.*?)'?\s*$/m)?.[1] || '';
        const contentStart = raw.indexOf('\n---\n', 4) + 5;
        const contentPreview = raw.slice(contentStart).replace(/[#*`\n]/g, '').slice(0, 100).trim();
        return { slug, title, date: dateStr, description, preview: contentPreview };
      })
    );
    return new Response(JSON.stringify(posts.filter(Boolean)), { status: 200 });
  } catch (err) {
    console.error('List/Get error:', err);
    return new Response(JSON.stringify({ error: '获取失败' }), { status: 500 });
  }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const { title, content, password, slug: customSlug } = body;

    if (password !== ADMIN_PASSWORD) {
      return new Response(JSON.stringify({ error: '密码错误' }), { status: 401 });
    }

    if (!title || !content) {
      return new Response(JSON.stringify({ error: '标题和内容不能为空' }), { status: 400 });
    }

    const slug = customSlug || title
      .toLowerCase()
      .replace(/[^\w一-鿿]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || `post-${Date.now()}`;

    const date = new Date().toISOString().split('T')[0];
    const description = content.replace(/[#*`\n]/g, '').slice(0, 120).trim() + '...';

    const frontmatter = [
      '---',
      `title: '${title.replace(/'/g, "\\'")}'`,
      `date: ${date}`,
      `description: '${description.replace(/'/g, "\\'")}'`,
      '---',
      '',
    ].join('\n');

    const mdContent = frontmatter + content;
    const filePath = path.join(POSTS_DIR, `${slug}.md`);

    await mkdir(POSTS_DIR, { recursive: true });
    await writeFile(filePath, mdContent, 'utf-8');

    return new Response(JSON.stringify({ slug, url: `/blog/${slug}/` }), { status: 200 });
  } catch (err) {
    console.error('Post error:', err);
    return new Response(JSON.stringify({ error: '发布失败' }), { status: 500 });
  }
};

export const PUT: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const { slug, title, content, password } = body;

    if (password !== ADMIN_PASSWORD) {
      return new Response(JSON.stringify({ error: '密码错误' }), { status: 401 });
    }

    const filePath = path.join(POSTS_DIR, `${slug}.md`);
    const existing = await readFile(filePath, 'utf-8').catch(() => null);
    if (!existing) {
      return new Response(JSON.stringify({ error: '文章不存在' }), { status: 404 });
    }

    // Preserve original creation date from existing frontmatter
    const existingFm = existing.match(/^---\n([\s\S]*?)\n---/);
    const origDate = existingFm?.[1]?.match(/date:\s*(.*?)\s*$/m)?.[1] ||
      new Date().toISOString().split('T')[0];

    const description = content.replace(/[#*`\n]/g, '').slice(0, 120).trim() + '...';

    const frontmatter = [
      '---',
      `title: '${title.replace(/'/g, "\\'")}'`,
      `date: ${origDate}`,
      `description: '${description.replace(/'/g, "\\'")}'`,
      '---',
      '',
    ].join('\n');

    await writeFile(filePath, frontmatter + content, 'utf-8');

    return new Response(JSON.stringify({ slug, url: `/blog/${slug}/` }), { status: 200 });
  } catch (err) {
    console.error('Update error:', err);
    return new Response(JSON.stringify({ error: '更新失败' }), { status: 500 });
  }
};

export const DELETE: APIRoute = async ({ request }) => {
  try {
    const body = await request.json();
    const { slug, password } = body;

    if (password !== ADMIN_PASSWORD) {
      return new Response(JSON.stringify({ error: '密码错误' }), { status: 401 });
    }

    if (!slug) {
      return new Response(JSON.stringify({ error: '缺少 slug' }), { status: 400 });
    }

    const filePath = path.join(POSTS_DIR, `${slug}.md`);
    await unlink(filePath);

    return new Response(JSON.stringify({ success: true }), { status: 200 });
  } catch (err) {
    console.error('Delete error:', err);
    return new Response(JSON.stringify({ error: '删除失败' }), { status: 500 });
  }
};
