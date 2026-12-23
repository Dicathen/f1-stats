<script lang="ts">
	import PositionBadge from '#lib/components/position-badge.svelte';
	import type { QualifyingResult } from '#lib/api/jolpica.ts';
	import { getTeamColor } from '#lib/utils/team-colors.ts';

	let { results }: { results: QualifyingResult[] } = $props();

	const PARTS = ['Q1', 'Q2', 'Q3'] as const;

	// The last part a driver reached is the one that set their position.
	const rows = $derived(
		results.map((result) => ({ result, last: PARTS.findLast((part) => result[part]) }))
	);
</script>

<ol class="space-y-2">
	{#each rows as { result, last } (result.Driver.driverId)}
		<li>
			<a
				href="/drivers/{result.Driver.driverId}"
				class="bg-secondary/50 hover:bg-secondary flex items-center justify-between gap-4 rounded-lg p-4 transition-colors"
			>
				<div class="flex items-center gap-4">
					<PositionBadge position={result.position} />
					<div>
						<p class="font-semibold" style="color: {getTeamColor(result.Constructor.name)}">
							{result.Driver.givenName}
							{result.Driver.familyName}
						</p>
						<p class="text-muted-foreground text-sm">{result.Constructor.name}</p>
					</div>
				</div>
				<!-- Narrow screens only have room for the time that counted. -->
				<dl class="flex shrink-0 gap-6 text-right font-mono">
					{#each PARTS as part (part)}
						<div class="w-20 {part === last ? '' : 'hidden sm:block'}">
							<dt class="text-muted-foreground text-xs">{part}</dt>
							<dd class="text-sm {part === last ? '' : 'text-muted-foreground'}">
								{result[part] || '–'}
							</dd>
						</div>
					{/each}
				</dl>
			</a>
		</li>
	{:else}
		<li class="text-muted-foreground">Qualifying results are not available yet.</li>
	{/each}
</ol>
