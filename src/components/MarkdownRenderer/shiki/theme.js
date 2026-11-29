import darkPlus from 'shiki/themes/dark-plus.mjs';

const theme = {
  ...darkPlus,
  colors: {
    ...darkPlus.colors,
    'editor.background': 'var(--color-code-bg)',
  },
};

export default theme;
