import type { APIRoute } from 'astro';
import { writeFile, mkdir, readFile } from 'fs/promises';
import path from 'path';

const POSTS_DIR = path.resolve(process.cwd(), 'src/content/blog');
const ADMIN_PASSWORD = 'nous123';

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

    await writeFile(filePath, frontmatter + content, 'utf-8');

    return new Response(JSON.stringify({ slug, url: `/blog/${slug}/` }), { status: 200 });
  } catch (err) {
    console.error('Update error:', err);
    return new Response(JSON.stringify({ error: '更新失败' }), { status: 500 });
  }
};
