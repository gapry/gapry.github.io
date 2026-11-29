import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeKatex from 'rehype-katex';
import rehypeStringify from 'rehype-stringify';
import rehypeShiki from './shiki/highlight.js';

const frontmatterPattern = /^---\s*\n([\s\S]*?)\n---\s*\n/;

const tableElements = new Set(['table', 'thead', 'tbody', 'tfoot', 'tr']);

function rehypeTables() {
  const visit = node => {
    if (tableElements.has(node.tagName)) {
      node.children = node.children.filter(child => child.type !== 'text' || child.value.trim());
    }

    if (node.properties?.align) {
      node.properties.style = `text-align: ${node.properties.align}`;
      delete node.properties.align;
    }

    node.children?.forEach(visit);
  };

  return visit;
}

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkRehype)
  .use(rehypeTables)
  .use(rehypeKatex)
  .use(rehypeShiki)
  .use(rehypeStringify);

function parseFrontmatter(source) {
  const match = source.match(frontmatterPattern);

  if (!match) {
    return { title: null, tags: [], body: source };
  }

  const field = name => match[1].match(new RegExp(`^${name}:\\s*(.*)$`, 'm'))?.[1].trim();

  return {
    title: field('title') ?? null,
    tags : (field('tags') ?? '').split(',').map(tag => tag.trim()).filter(Boolean),
    body : source.slice(match[0].length).trim(),
  };
}

export async function renderMarkdown(source) {
  const { title, tags, body } = parseFrontmatter(source);
  const html = String(await processor.process(body));

  return { title, tags, html };
}
