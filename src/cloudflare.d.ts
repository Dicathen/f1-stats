/**
 * The few Workers runtime APIs this app uses. Declared by hand because
 * @cloudflare/workers-types replaces the DOM types the browser code relies on.
 */
declare module 'cloudflare:workers' {
	/** Keeps the Worker alive until `promise` settles, without delaying the response. */
	export function waitUntil(promise: Promise<unknown>): void;
}

interface CacheStorage {
	/** Cloudflare's shared edge cache; absent outside the Workers runtime. */
	readonly default?: Cache;
}
