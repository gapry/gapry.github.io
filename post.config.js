import fs from 'fs';
import path from 'path';
import { renderMarkdown } from './src/components/MarkdownRenderer/markdown.js';

const postsDir = './public/posts';
const distDir  = './dist';
const allPosts = [];
const sources  = new Map();
const years    = fs.readdirSync(postsDir);

years.forEach(year => {
  const yearPath = path.join(postsDir, year);

  if (fs.lstatSync(yearPath).isDirectory()) {
    const files = fs.readdirSync(yearPath);

    files.forEach(file => {
      if (file.endsWith('.md')) {
        const filePath = path.join(yearPath, file);
        const content  = fs.readFileSync(filePath, 'utf8');

        const tagsMatch = content.match(/^tags:\s*(.*)$/m);

        let tags = [];
        if (tagsMatch) {
          tags = tagsMatch[1]
            .split(',')
            .map(t => t.trim())
            .filter(Boolean); 
        }

        const titleMatch = content.match(/^title:\s*(.*)$/m);

        const fileName = file.replace('.md', '');
        const parts    = fileName.split('-');

        const y    = parts[0];
        const m    = parts[1];
        const d    = parts[2];
        const slug = parts.slice(3).join('-');

        sources.set(fileName, content);

        allPosts.push({
          year         : y,
          month        : m,
          day          : d,
          slug,
          tags,
          originalName : fileName,
          title        : titleMatch ? titleMatch[1].trim() : slug.replace(/-/g, ' '),
          date         : `${y}-${m}-${d}`
        });
      }
    });
  }
});

allPosts.sort((a, b) => {
  const dateCompare = b.date.localeCompare(a.date);

  if (dateCompare === 0) {
    return b.originalName.localeCompare(a.originalName);
  }
  return dateCompare;
});

const postsData = JSON.stringify(allPosts, null, 2);
fs.writeFileSync('./public/posts.json', postsData);

if (fs.existsSync(path.join(distDir, 'index.html'))) {
  const template = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');

  const writePage = (file, preload) => {
    const preloadTag = `  <link rel="preload" href="${preload}" as="fetch" crossorigin>\n  </head>`;
    fs.writeFileSync(file, preload ? template.replace('</head>', preloadTag) : template);
  };

  const writeContent = async (file, source) => {
    fs.writeFileSync(file, JSON.stringify(await renderMarkdown(source)));
  };

  fs.writeFileSync(path.join(distDir, 'posts.json'), postsData);
  writePage(path.join(distDir, 'index.html'), '/posts.json');

  for (const post of allPosts) {
    const targetDir = path.join(distDir, post.year, post.month, post.day);

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, {
        recursive: true
      });
    }

    writePage(
      path.join(targetDir, `${post.slug}.html`),
      `/${post.year}/${post.month}/${post.day}/${post.slug}.json`
    );

    await writeContent(
      path.join(targetDir, `${post.slug}.json`),
      sources.get(post.originalName)
    );
  }

  const allTags = [...new Set(allPosts.flatMap(p => p.tags))];
  
  allTags.forEach(tag => {
    const tagDir = path.join(distDir, 'tag', tag);

    if (!fs.existsSync(tagDir)) {
      fs.mkdirSync(tagDir, { 
        recursive: true 
      });
    }
    
    writePage(path.join(tagDir, 'index.html'), '/posts.json');
  });

  const tagsPageDir = path.join(distDir, 'tags');
  if (!fs.existsSync(tagsPageDir)) {
    fs.mkdirSync(tagsPageDir, { recursive: true });
  }
  writePage(path.join(tagsPageDir, 'index.html'), '/posts.json');

  const PagesComponents = {
    '404.html'  : null,
    'about.html': '/about.json',
    'tags.html' : '/posts.json',
  };
  Object.entries(PagesComponents).forEach(([page, preload]) => {
    writePage(path.join(distDir, page), preload);
  });

  await writeContent(
    path.join(distDir, 'about.json'),
    fs.readFileSync('./public/about.md', 'utf8')
  );
}

console.log(`✅ Build ${allPosts.length} Posts Successfully`);
