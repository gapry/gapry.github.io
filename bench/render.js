import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderMarkdown } from '../src/components/MarkdownRenderer/markdown.js';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));

const files = [
  'about.md',
  ...readdirSync(`${publicDir}posts`, { recursive: true })
    .filter(file => file.endsWith('.md'))
    .sort()
    .map(file => `posts/${file}`),
];

const results = files.map(file => ({
  name  : file.split('/').pop().replace(/\.md$/, ''),
  source: readFileSync(`${publicDir}${file}`, 'utf8'),
}));

for (const pass of ['cold', 'warm']) {
  for (const result of results) {
    const start = performance.now();
    const post  = await renderMarkdown(result.source);

    result[pass] = performance.now() - start;
    result.kb    = JSON.stringify(post).length / 1024;
  }
}

const width = Math.max(...results.map(result => result.name.length));
const sum   = key => results.reduce((total, result) => total + result[key], 0);
const row   = (name, cold, warm, kb) => console.log(
  `${name.padEnd(width)}  ${String(cold).padStart(7)}  ${String(warm).padStart(7)}  ${String(kb).padStart(7)}`
);

console.log('render: markdown -> json at build time');
row('file', 'cold ms', 'warm ms', 'json KB');

for (const result of results) {
  row(result.name, Math.round(result.cold), Math.round(result.warm), result.kb.toFixed(1));
}

row('total', Math.round(sum('cold')), Math.round(sum('warm')), sum('kb').toFixed(1));
