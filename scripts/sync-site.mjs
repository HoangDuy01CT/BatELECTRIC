// Sau khi build: chép bản đã build vào thư mục site/ để commit cùng mã nguồn.
// index.html gốc tự chuyển sang ./site/ khi GitHub Pages phục vụ mã nguồn (Source = Deploy from a branch).
import { cpSync, existsSync, rmSync } from 'node:fs';
if (!existsSync('dist')) throw new Error('Chưa có thư mục dist: chạy vite build trước.');
rmSync('site', { recursive: true, force: true });
cpSync('dist', 'site', { recursive: true });
rmSync('site/artifact.html', { force: true });
console.log('Đã cập nhật thư mục site/');
