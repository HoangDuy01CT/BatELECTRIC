import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const pkg = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string };
const BUILD = new Date().toISOString().replace(/\D/g, '').slice(0, 12);
const VERSION = `${pkg.version}+${BUILD}`;

/** Sinh dist/sw.js: danh sách tệp cần lưu ngoại tuyến và mã phiên bản (đổi mỗi lần build để máy khách tự cập nhật). */
function serviceWorker(): Plugin {
  let outDir = 'dist';
  return {
    name: 'batelectric-sw',
    apply: 'build',
    configResolved(c) {
      outDir = c.build.outDir;
    },
    closeBundle() {
      const all: string[] = [];
      const walk = (d: string) => {
        for (const n of readdirSync(d)) {
          const f = join(d, n);
          if (statSync(f).isDirectory()) walk(f);
          else all.push(relative(outDir, f).split('\\').join('/'));
        }
      };
      walk(outDir);
      const skip = /^(sw\.js|splash-|logo-full|logo-wordmark)/;
      const files = ['./', ...all.filter((f) => !skip.test(f)).map((f) => `./${f}`)];
      const tpl = readFileSync('./sw.template.js', 'utf8');
      writeFileSync(join(outDir, 'sw.js'), tpl.replaceAll('__VERSION__', VERSION).replaceAll('__FILES__', JSON.stringify(files)));
    },
  };
}

export default defineConfig({
  base: './', // chạy được ở thư mục con (GitHub Pages)
  plugins: [react(), serviceWorker()],
  define: { __APP_VERSION__: JSON.stringify(VERSION) },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
