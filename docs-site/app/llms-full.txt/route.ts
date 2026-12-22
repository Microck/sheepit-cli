import { source } from '@/lib/source';

export const revalidate = false;
export const dynamic = 'force-static';

export async function GET(): Promise<Response> {
  const pages = await Promise.all(
    source.getPages().map(async (page) => `# ${page.data.title} (${page.url})\n\n${await page.data.getText('processed')}`),
  );
  return new Response(pages.join('\n\n'), {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
}
