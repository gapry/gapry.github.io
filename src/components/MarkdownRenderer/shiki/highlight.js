import rehypeShikiFromHighlighter from '@shikijs/rehype/core';
import { createHighlighterCore } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import asm from 'shiki/langs/asm.mjs';
import c from 'shiki/langs/c.mjs';
import cpp from 'shiki/langs/cpp.mjs';
import shellscript from 'shiki/langs/shellscript.mjs';
import shellsession from 'shiki/langs/shellsession.mjs';
import theme from './theme.js';

const highlighterPromise = createHighlighterCore({
  themes: [theme],
  langs: [asm, c, cpp, shellscript, shellsession],
  engine: createJavaScriptRegexEngine(),
  langAlias: {
    console: 'shellsession',
  },
});

export default function rehypeShiki() {
  return async (tree, file) => {
    const highlighter = await highlighterPromise;
    const transformer = rehypeShikiFromHighlighter(highlighter, {
      theme,
      fallbackLanguage: 'text',
    });

    return transformer(tree, file);
  };
}
