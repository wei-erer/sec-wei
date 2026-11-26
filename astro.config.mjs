import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import site from './src/site.config.mjs';

// 代码高亮主题：荧光绿终端风（如需换回内置主题，把 theme 改成 'github-dark-default'）
// 配色思路：绿色只留给关键字，字符串走琥珀、函数走青绿、变量近白、
// 属性薄荷绿、修饰符（public/private）压暗一档，避免整块代码「一锅绿」
const terminalTheme = {
  name: 'sec-wei-terminal',
  type: 'dark',
  colors: {
    'editor.background': '#060b07',
    'editor.foreground': '#dbeadf',
  },
  settings: [
    { settings: { foreground: '#dbeadf', background: '#060b07' } },
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: '#5f7d6b', fontStyle: 'italic' } },
    { scope: ['string', 'string.quoted', 'string.template', 'punctuation.definition.string'], settings: { foreground: '#edc98a' } },
    { scope: ['keyword', 'storage', 'storage.type', 'keyword.control'], settings: { foreground: '#2fe07a' } },
    { scope: ['storage.modifier', 'keyword.other'], settings: { foreground: '#4fc98a' } },
    { scope: ['entity.name.function', 'support.function', 'meta.function-call'], settings: { foreground: '#56d3c2' } },
    { scope: ['constant.numeric', 'constant.language', 'constant.character', 'support.constant'], settings: { foreground: '#ffbf8a' } },
    { scope: ['variable.other.property', 'variable.other.object.property'], settings: { foreground: '#a9e6c6' } },
    { scope: ['variable', 'variable.other', 'variable.parameter'], settings: { foreground: '#e9f4ec' } },
    { scope: ['entity.name.tag', 'entity.name.type', 'support.class', 'entity.name.class'], settings: { foreground: '#9fe3c2' } },
    { scope: ['entity.other.attribute-name'], settings: { foreground: '#edc98a' } },
    { scope: ['keyword.operator', 'operator'], settings: { foreground: '#8fdcaa' } },
    { scope: ['punctuation', 'meta.brace'], settings: { foreground: '#6e8d7b' } },
    { scope: ['punctuation.section.embedded'], settings: { foreground: '#4a7a5e' } },
    { scope: ['markup.heading', 'markup.bold'], settings: { foreground: '#2fe07a', fontStyle: 'bold' } },
    { scope: ['markup.italic'], settings: { fontStyle: 'italic' } },
    { scope: ['markup.inserted'], settings: { foreground: '#2fe07a' } },
    { scope: ['markup.deleted'], settings: { foreground: '#ff6b64' } },
    { scope: ['invalid'], settings: { foreground: '#ff6b64' } },
  ],
};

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
      theme: terminalTheme,
      wrap: false,
    },
  },
});
