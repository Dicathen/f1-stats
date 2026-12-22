import adapter from '@sveltejs/adapter-cloudflare';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			preprocess: vitePreprocess(),

			// The site is hosted on Cloudflare Pages. Stay on adapter-cloudflare 8:
			// version 9 dropped Pages and only builds for Cloudflare Workers.
			adapter: adapter()
		})
	]
});
