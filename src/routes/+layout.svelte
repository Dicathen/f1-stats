<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';

	let { children } = $props();

	const navLinks = [
		{ href: '/', label: 'Home' },
		{ href: '/drivers', label: 'Drivers' },
		{ href: '/constructors', label: 'Constructors' },
		{ href: '/races', label: 'Races' },
		{ href: '/about', label: 'About' }
	];

	/** Detail pages such as /drivers/norris belong to their section's link. */
	function isActive(href: string) {
		const { pathname } = page.url;
		return pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));
	}
</script>

<div class="min-h-screen bg-background">
	<header class="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-50">
		<nav class="container mx-auto px-4 py-4">
			<div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
				<a href="/" class="flex items-center gap-2 text-2xl font-bold">
					<div class="w-8 h-8 bg-primary rounded flex items-center justify-center">
						<span class="text-primary-foreground font-mono text-xl">F1</span>
					</div>
					<span class="text-foreground">Stats</span>
				</a>

				<ul class="flex items-center gap-4 sm:gap-6">
					{#each navLinks as link (link.href)}
						<li>
							<a
								href={link.href}
								aria-current={isActive(link.href) ? 'page' : undefined}
								class="text-sm font-medium transition-colors hover:text-primary {isActive(link.href)
									? 'text-primary'
									: 'text-muted-foreground'}"
							>
								{link.label}
							</a>
						</li>
					{/each}
				</ul>
			</div>
		</nav>
	</header>

	<main class="container mx-auto px-4 py-8">
		{@render children()}
	</main>

	<footer class="border-t border-border mt-16 py-8">
		<div class="container mx-auto px-4 text-center text-sm text-muted-foreground">
			<p>F1 Stats - Formula 1 statistics and data</p>
		</div>
	</footer>
</div>
