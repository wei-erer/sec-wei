import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import site from './src/site.config.mjs';

// ── 代码高亮：浅色 / 深色两套 shiki 主题，跟随站点的 data-theme 切换 ──────────
// 配色思路：绿色只留给关键字（加粗），字符串走琥珀、函数走青绿、变量近白/深墨、
// 属性薄荷绿、修饰符压暗一档 —— 避免整块代码「一锅绿」；浅色主题不再是黑底
const codePalette = {
  dark: {
    bg: '#060b07',
    fg: '#dbeadf',
    comment: '#5f7d6b',
    string: '#edc98a',
    keyword: '#2fe07a',
    modifier: '#4fc98a',
    func: '#56d3c2',
    number: '#ffbf8a',
    property: '#a9e6c6',
    variable: '#e9f4ec',
    type: '#9fe3c2',
    operator: '#8fdcaa',
    punctuation: '#6e8d7b',
    embedded: '#4a7a5e',
    invalid: '#ff6b64',
  },
  light: {
    bg: '#f7fbf5',
    fg: '#24352b',
    comment: '#7d9486',
    string: '#8a5a00',
    keyword: '#0a7f3f',
    modifier: '#3d8f61',
    func: '#0b6f68',
    number: '#a94a06',
    property: '#16694a',
    variable: '#24352b',
    type: '#0f6b4f',
    operator: '#4b7a5f',
    punctuation: '#7c9584',
    embedded: '#86a493',
    invalid: '#b3261e',
  },
};

function makeCodeTheme(type) {
  const c = codePalette[type];
  return {
    name: `sec-wei-${type}`,
    type,
    colors: {
      'editor.background': c.bg,
      'editor.foreground': c.fg,
    },
    settings: [
      { settings: { foreground: c.fg, background: c.bg } },
      { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: c.comment, fontStyle: 'italic' } },
      { scope: ['string', 'string.quoted', 'string.template', 'punctuation.definition.string'], settings: { foreground: c.string } },
      { scope: ['keyword', 'storage', 'storage.type', 'keyword.control'], settings: { foreground: c.keyword, fontStyle: 'bold' } },
      { scope: ['storage.modifier', 'keyword.other'], settings: { foreground: c.modifier } },
      { scope: ['entity.name.function', 'support.function', 'meta.function-call'], settings: { foreground: c.func } },
      { scope: ['constant.numeric', 'constant.language', 'constant.character', 'support.constant'], settings: { foreground: c.number } },
      { scope: ['variable.other.property', 'variable.other.object.property'], settings: { foreground: c.property } },
      { scope: ['variable', 'variable.other', 'variable.parameter'], settings: { foreground: c.variable } },
      { scope: ['entity.name.tag', 'entity.name.type', 'support.class', 'entity.name.class'], settings: { foreground: c.type } },
      { scope: ['entity.other.attribute-name'], settings: { foreground: c.string } },
      { scope: ['keyword.operator', 'operator'], settings: { foreground: c.operator } },
      { scope: ['punctuation', 'meta.brace'], settings: { foreground: c.punctuation } },
      { scope: ['punctuation.section.embedded'], settings: { foreground: c.embedded } },
      { scope: ['markup.heading', 'markup.bold'], settings: { foreground: c.keyword, fontStyle: 'bold' } },
      { scope: ['markup.italic'], settings: { fontStyle: 'italic' } },
      { scope: ['markup.inserted'], settings: { foreground: c.keyword } },
      { scope: ['markup.deleted', 'invalid'], settings: { foreground: c.invalid } },
    ],
  };
}

// 项目站点（base 不是 '/'）时，把 markdown 里的 /images/... 和站内链接自动加上 base 前缀
function rehypeBasePath({ base }) {
  if (!base || base === '/') return () => () => {};
  const prefix = base.replace(/\/+$/, '');
  const walk = (node, fn) => {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'element') fn(node);
    if (Array.isArray(node.children)) node.children.forEach((child) => walk(child, fn));
  };
  const rewrite = (value) =>
    typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')
      ? prefix + value
      : value;

  return () => (tree) => {
    walk(tree, (node) => {
      if (!node.properties) return;
      if (node.tagName === 'img') node.properties.src = rewrite(node.properties.src);
      if (node.tagName === 'a') node.properties.href = rewrite(node.properties.href);
    });
  };
}

export default defineConfig({
  site: site.url,
  base: site.base,
  trailingSlash: 'ignore',
  prefetch: { prefetchAll: true, defaultStrategy: 'viewport' },
  integrations: [sitemap({ filter: (page) => !page.includes('/404') })],
  // Windows 下写文件时 Vite watcher 偶尔会 EBUSY，把临时文件/日志/截图目录排除掉
  vite: {
    server: {
      watch: {
        ignored: ['**/.shots/**', '**/*.log', '**/*.tmp', '**/*.tmpdir/**', '**/*~'],
      },
    },
  },
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex, rehypeBasePath({ base: site.base })],
    shikiConfig: {
      themes: { light: makeCodeTheme('light'), dark: makeCodeTheme('dark') },
      defaultColor: false, // 颜色全交给 CSS 的 --shiki-light / --shiki-dark 变量，按 data-theme 切
      wrap: false,
    },
  },
});
