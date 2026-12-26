import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** 打包成單一 HTML，傳一個檔案或連結就能玩，也不怕讀不到其他檔案 */
const singleFile = (): Plugin => ({
  name: 'single-file',
  enforce: 'post',
  generateBundle(_, bundle) {
    const page = bundle['index.html'];
    if (page?.type !== 'asset') return;
    let html = String(page.source);
    for (const [name, file] of Object.entries(bundle)) {
      if (file === page) continue;
      const code = file.type === 'chunk' ? file.code : String(file.source);
      const tag =
        file.type === 'chunk'
          ? `<script type="module">${code.replaceAll('</script', '<\\/script')}</script>`
          : `<style>${code}</style>`;
      const link = new RegExp(`<(script|link)[^>]*${name}[^>]*>(</script>)?`);
      html = html.replace(link, () => tag);
      Reflect.deleteProperty(bundle, name);
    }
    page.source = html;
  },
});

export default defineConfig({
  base: './',
  assetsInclude: ['**/*.bin'],
  plugins: [singleFile()],
  build: { target: 'es2022', assetsInlineLimit: 9_000_000, chunkSizeWarningLimit: 9000 },
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      // 純邏輯一定要有測試；需要顯示卡的 3D 程式由 e2e 實際開瀏覽器檢查
      include: [
        'src/rules/**',
        'src/ai/**',
        'src/app/{session,table,narration,resultView,storage,chatter,touches}.ts',
        'src/scene/layout.ts',
        'src/scene/handLayout.ts',
        'src/scene/{view,cast,walker}.ts',
      ],
      thresholds: { statements: 95, branches: 90, functions: 95, lines: 95 },
    },
  },
});
