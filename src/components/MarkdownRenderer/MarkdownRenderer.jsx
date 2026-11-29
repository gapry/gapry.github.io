import 'katex/dist/katex.min.css';
import './MarkdownRenderer.css';

export default function MarkdownRenderer({ post }) {
  return (
    <article className="markdown-body">
      {post.tags.length > 0 && (
        <div className="tag-list post-metadata">
          {post.tags.map(tag => (
            <a key={tag} href={`/tag/${tag}`} className="blog-post-tags">
              #{tag}
            </a>
          ))}
        </div>
      )}

      <div className="markdown-content" dangerouslySetInnerHTML={{ __html: post.html }} />
    </article>
  );
}
