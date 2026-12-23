<script lang="ts">
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle
	} from '#lib/components/ui/card/index.ts';
	import { getTeamColor } from '#lib/utils/team-colors.ts';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>{data.season} Constructors · F1 Stats</title>
	<meta
		name="description"
		content="Formula 1 constructors' championship standings for the {data.season} season, with each team's points, wins and drivers."
	/>
</svelte:head>

<div class="space-y-6">
	<div>
		<h1 class="mb-2 text-4xl font-bold">Constructors</h1>
		<p class="text-muted-foreground">Team standings for the {data.season} season</p>
	</div>

	<Card>
		<CardHeader>
			<CardTitle>Constructors' Championship</CardTitle>
			<CardDescription>Points from both cars, including sprint races</CardDescription>
		</CardHeader>
		<CardContent>
			{#if data.teams.length > 0}
				<ol class="space-y-2">
					{#each data.teams as team (team.Constructor.constructorId)}
						<li class="bg-secondary/50 flex items-center justify-between gap-4 rounded-lg p-4">
							<div class="flex min-w-0 items-center gap-4">
								<div
									class="bg-primary/20 text-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-bold"
								>
									{team.position}
								</div>
								<div class="min-w-0">
									<h2 class="font-semibold" style="color: {getTeamColor(team.Constructor.name)}">
										{team.Constructor.name}
									</h2>
									<ul class="text-muted-foreground flex flex-wrap gap-x-3 text-sm">
										{#each team.drivers as driver (driver.driverId)}
											<li>
												<a
													href="/drivers/{driver.driverId}"
													class="hover:text-foreground underline underline-offset-2"
												>
													<span class="hidden sm:inline">{driver.givenName}</span>
													{driver.familyName}
												</a>
											</li>
										{/each}
									</ul>
								</div>
							</div>
							<div class="flex shrink-0 items-center gap-6 text-right">
								<div class="hidden sm:block">
									<p class="text-lg font-bold">{team.wins}</p>
									<p class="text-muted-foreground text-xs">{team.wins === '1' ? 'win' : 'wins'}</p>
								</div>
								<div class="min-w-20">
									<p class="text-lg font-bold">{team.points}</p>
									<p class="text-muted-foreground text-xs">
										{team.gap > 0 ? `${team.gap} behind` : 'points'}
									</p>
								</div>
							</div>
						</li>
					{/each}
				</ol>
			{:else}
				<p class="text-muted-foreground">No races have been completed this season yet.</p>
			{/if}
		</CardContent>
	</Card>
</div>
