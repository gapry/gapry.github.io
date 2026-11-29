import { MarkdownHooks } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import './MarkdownRenderer.css';

const rehypeShiki = () => async (tree, file) => {
  const { default: rehypeShikiPlugin } = await import('./shiki/highlight.js');
  return rehypeShikiPlugin()(tree, file);
};

export default function MarkdownRenderer({ content }) {
  const frontmatterMatch = content.match(/^---\s*\n([\s\S]*?)\n---\s*\n/);
  
  let tags = [];
  let cleanContent = content;

  if (frontmatterMatch) {
    const frontmatter = frontmatterMatch[1];
    const tagsLine = frontmatter.match(/^tags:\s*(.*)$/m);
    if (tagsLine) {
      tags = tagsLine[1].split(',').map(t => t.trim()).filter(Boolean);
    }
    cleanContent = content.replace(/^---\s*\n[\s\S]*?\n---\s*\n/, '').trim();
  }

  return (
    <article className="markdown-body">
      {tags.length > 0 && (
        <div className="tag-list post-metadata">
          {tags.map(tag => (
            <a key={tag} href={`/tag/${tag}`} className="blog-post-tags">
              #{tag}
            </a>
          ))}
        </div>
      )}

      <MarkdownHooks
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, rehypeShiki]}
      >
        {cleanContent}
      </MarkdownHooks>
    </article>
  );
}
