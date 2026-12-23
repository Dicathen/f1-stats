<script lang="ts">
	import { untrack } from 'svelte';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle
	} from '#lib/components/ui/card/index.ts';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import LapTimeBoxChart from '#lib/components/lap-time-box-chart.svelte';
	import LapTimeLineChart from '#lib/components/lap-time-line-chart.svelte';
	import QualifyingResults from '#lib/components/qualifying-results.svelte';
	import RaceResults from '#lib/components/race-results.svelte';
	import TrackMap from '#lib/components/track-map.svelte';
	import { getDriverLapTimes, isFinisher, lapTimeToSeconds } from '#lib/api/jolpica.ts';
	import { formatDate, weekendSessions } from '#lib/utils/dates.ts';
	import { getSeriesStyles, getTeamColor } from '#lib/utils/team-colors.ts';
	import type { ResultSession } from '#lib/utils/sessions.ts';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const race = $derived(data.race);
	const hasResults = $derived((race.Results?.length ?? 0) > 0);
	const schedule = $derived(hasResults ? [] : weekendSessions(race));

	const SESSION_LABELS: Record<ResultSession, { tab: string; description: string }> = {
		race: { tab: 'Race', description: 'Final classification' },
		qualifying: {
			tab: 'Qualifying',
			description: 'Best lap in each part. Grid penalties are applied afterwards.'
		},
		sprint: { tab: 'Sprint', description: 'Sprint classification' }
	};

	type LapTimeSeries = { driver: string; lapTimes: number[]; color: string; dashed: boolean };

	let lapTimeData = $state<LapTimeSeries[]>([]);
	let lapTimesLoading = $state(true);
	let lapTimesFailed = $state(false);

	// Strings rather than `data` itself, which is a new object on every tab
	// change and would reload the charts each time.
	const raceKey = $derived(`${data.season}-${data.round}`);
	const showsRace = $derived(data.session === 'race');
	let loadedFor = '';

	// Lap times are three extra requests and only feed the charts, so they load
	// after the results, and only once the race tab is opened.
	$effect(() => {
		if (!showsRace || loadedFor === raceKey) return;
		const key = raceKey;
		const { season, round, podium } = untrack(() => ({
			season: data.season,
			round: data.round,
			podium: race.Results?.slice(0, 3) ?? []
		}));

		let cancelled = false;
		lapTimesLoading = true;
		lapTimesFailed = false;
		lapTimeData = [];

		if (podium.length === 0) {
			lapTimesLoading = false;
			return;
		}

		Promise.all(podium.map((result) => getDriverLapTimes(season, round, result.Driver.driverId)))
			.then((allLapTimes) => {
				if (cancelled) return;
				loadedFor = key;
				const styles = getSeriesStyles(podium.map((result) => result.Constructor.name));
				lapTimeData = allLapTimes
					.map((timings, index) => {
						const { Driver } = podium[index];
						return {
							driver: `${Driver.givenName} ${Driver.familyName}`,
							lapTimes: timings.map((t) => lapTimeToSeconds(t.time)),
							...styles[index]
						};
					})
					.filter((d) => d.lapTimes.length > 0);
			})
			.catch(() => {
				if (!cancelled) lapTimesFailed = true;
			})
			.finally(() => {
				if (!cancelled) lapTimesLoading = false;
			});

		return () => {
			cancelled = true;
		};
	});
</script>

<svelte:head>
	<title>{race.raceName} {race.season} · F1 Stats</title>
	<meta
		name="description"
		content={hasResults
			? `Full classification for the ${race.season} ${race.raceName} at ${race.Circuit.circuitName}, with lap-time distribution for the podium finishers.`
			: `Schedule and track layout for the ${race.season} ${race.raceName} at ${race.Circuit.circuitName}.`}
	/>
</svelte:head>

<div class="space-y-6">
	<Button href="/races?season={race.season}" variant="ghost" class="mb-4">← Back to Races</Button>

	<!-- Race Header -->
	<div class="bg-card border-border flex flex-col gap-6 rounded-lg border p-6 md:flex-row md:p-8">
		<div class="flex-1">
			<div class="mb-4 flex flex-wrap items-start justify-between gap-4">
				<div>
					<h1 class="mb-2 text-3xl font-bold md:text-4xl">{race.raceName}</h1>
					<p class="text-muted-foreground text-lg">{race.Circuit.circuitName}</p>
				</div>
				<Badge class="bg-primary text-primary-foreground">
					{formatDate(race.date, 'long')}
				</Badge>
			</div>

			<div class="mt-6 grid gap-4 md:grid-cols-3">
				<div>
					<p class="text-muted-foreground mb-1 text-sm">Country</p>
					<p class="font-semibold">{race.Circuit.Location.country}</p>
				</div>
				<div>
					<p class="text-muted-foreground mb-1 text-sm">Location</p>
					<p class="font-semibold">{race.Circuit.Location.locality}</p>
				</div>
				<div>
					<p class="text-muted-foreground mb-1 text-sm">Round</p>
					<p class="font-semibold">{race.round}</p>
				</div>
			</div>
		</div>

		<TrackMap
			circuitId={race.Circuit.circuitId}
			circuitName={race.Circuit.circuitName}
			class="self-center md:self-start"
		/>
	</div>

	{#if !hasResults}
		<!-- Weekend schedule, until the race has a classification -->
		<Card>
			<CardHeader>
				<CardTitle>Weekend Schedule</CardTitle>
				<CardDescription>Results appear here after each session. Times are in UTC.</CardDescription>
			</CardHeader>
			<CardContent>
				<ul class="space-y-2">
					{#each schedule as session (session.name)}
						<li class="bg-secondary/50 flex items-center justify-between rounded-lg p-4">
							<span class="font-semibold">{session.name}</span>
							<span class="text-muted-foreground font-mono text-sm">{session.start}</span>
						</li>
					{/each}
				</ul>
			</CardContent>
		</Card>
	{/if}

	{#if data.session}
		<!-- Results: plain links, so a tab can be shared and opened directly -->
		<Card>
			<CardHeader>
				<CardTitle>{SESSION_LABELS[data.session].tab} Results</CardTitle>
				<CardDescription>{SESSION_LABELS[data.session].description}</CardDescription>
				{#if data.sessions.length > 1}
					<nav class="mt-2 flex gap-2" aria-label="Session results">
						{#each data.sessions as session, i (session)}
							<a
								href="/races/{raceKey}{i === 0 ? '' : `?session=${session}`}"
								data-sveltekit-reset="false"
								aria-current={session === data.session ? 'page' : undefined}
								class="rounded-lg px-4 py-2 text-sm font-medium transition-colors {session ===
								data.session
									? 'bg-primary text-primary-foreground'
									: 'bg-secondary/50 hover:bg-secondary'}"
							>
								{SESSION_LABELS[session].tab}
							</a>
						{/each}
					</nav>
				{/if}
			</CardHeader>
			<CardContent>
				{#if data.session === 'qualifying'}
					<QualifyingResults results={data.qualifying} />
				{:else if data.session === 'sprint'}
					<RaceResults results={data.sprint} />
				{:else}
					<RaceResults results={race.Results ?? []} />
				{/if}
			</CardContent>
		</Card>
	{/if}

	{#if showsRace}
		<!-- Lap Time Charts -->
		{#if lapTimesLoading}
			<p class="text-muted-foreground" aria-live="polite">Loading lap times…</p>
		{:else if lapTimesFailed}
			<p class="text-muted-foreground" aria-live="polite">
				Lap time data is unavailable right now.
			</p>
		{:else if lapTimeData.length > 0}
			<LapTimeBoxChart data={lapTimeData} />
			<LapTimeLineChart data={lapTimeData} />
		{/if}

		<!-- Race Stats -->
		<Card>
			<CardHeader>
				<CardTitle>Race Statistics</CardTitle>
			</CardHeader>
			<CardContent>
				{#if race.Results && race.Results[0]}
					<div class="grid gap-4 md:grid-cols-2">
						<div>
							<p class="text-muted-foreground mb-1 text-sm">Winner</p>
							<p
								class="text-lg font-semibold"
								style="color: {getTeamColor(race.Results[0].Constructor.name)}"
							>
								{race.Results[0].Driver.givenName}
								{race.Results[0].Driver.familyName}
							</p>
						</div>
						<div>
							<p class="text-muted-foreground mb-1 text-sm">Winning Time</p>
							<p class="font-mono text-lg font-semibold">{race.Results[0].Time?.time || 'N/A'}</p>
						</div>
						<div>
							<p class="text-muted-foreground mb-1 text-sm">Total Finishers</p>
							<p class="text-lg font-semibold">
								{race.Results.filter((r) => isFinisher(r.status)).length}
							</p>
						</div>
						<div>
							<p class="text-muted-foreground mb-1 text-sm">Season Round</p>
							<p class="text-lg font-semibold">Round {race.round} of {race.season}</p>
						</div>
					</div>
				{/if}
			</CardContent>
		</Card>
	{/if}
</div>
