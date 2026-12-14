import { defineConfig } from 'vite';
// base './' so the same build works on GitHub Pages project subpath
// (tbdavid2019.github.io/888imgtools/) and on Cloudflare Pages root.
export default defineConfig({ base: './', build: { target: 'es2022' } });
