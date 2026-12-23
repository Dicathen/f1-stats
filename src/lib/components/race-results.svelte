<script lang="ts">
	import PositionBadge from '#lib/components/position-badge.svelte';
	import type { RaceResult } from '#lib/api/jolpica.ts';
	import { getTeamColor } from '#lib/utils/team-colors.ts';

	/** Classification of a race or a sprint, which the API reports the same way. */
	let { results }: { results: RaceResult[] } = $props();
</script>

<ol class="space-y-2">
	{#each results as result (result.Driver.driverId)}
		<li>
			<a
				href="/drivers/{result.Driver.driverId}"
				class="bg-secondary/50 hover:bg-secondary flex items-center justify-between gap-4 rounded-lg p-4 transition-colors"
			>
				<div class="flex items-center gap-4">
					<PositionBadge position={result.position} medals />
					<div>
						<p class="font-semibold" style="color: {getTeamColor(result.Constructor.name)}">
							{result.Driver.givenName}
							{result.Driver.familyName}
						</p>
						<p class="text-muted-foreground text-sm">{result.Constructor.name}</p>
					</div>
				</div>
				<div class="text-right">
					<p class="font-mono text-sm">
						{result.status !== 'Finished' ? result.status : result.Time?.time}
					</p>
					<p class="text-muted-foreground text-xs">{result.points} pts</p>
				</div>
			</a>
		</li>
	{:else}
		<li class="text-muted-foreground">Results are not available yet.</li>
	{/each}
</ol>
