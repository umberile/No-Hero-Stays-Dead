import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained index.html: opens by double-click, and zips straight to itch.io.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
});
