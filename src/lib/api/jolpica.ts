import { getFromCache, saveToCache } from './cache';

const BASE_URL = 'https://api.jolpi.ca/ergast/f1';

/** The `fetch` supplied to a SvelteKit `load`, or the global one. */
type Fetcher = typeof globalThis.fetch;

export interface RequestOptions {
	/**
	 * Pass the `fetch` from a `load` function. SvelteKit then inlines the
	 * response into the SSR payload so the client does not refetch on hydration.
	 */
	fetch?: Fetcher;
}

export class ApiError extends Error {
	readonly status?: number;

	constructor(message: string, options: { status?: number; cause?: unknown } = {}) {
		super(message, { cause: options.cause });
		this.name = 'ApiError';
		this.status = options.status;
	}

	/** jolpica rate-limits aggressively; callers surface this differently. */
	get isRateLimited(): boolean {
		return this.status === 429;
	}
}

/**
 * Requests already in flight, keyed by cache key. Without this, two callers
 * that start the same request concurrently both miss the cache and both hit
 * the network -- which is exactly what a driver page does when it asks for a
 * driver's results and their season stats at the same time.
 *
 * Scoped per fetch function rather than module-wide. On the server, SvelteKit
 * hands each request its own `fetch`, and module state on Cloudflare Workers
 * outlives a single request: a shared map would let one visitor's request
 * await a promise owned by another's, which the Workers runtime does not
 * support. Per-fetch scoping keeps the dedup inside one page load.
 */
const inFlightByFetch = new WeakMap<Fetcher, Map<string, Promise<unknown>>>();

function inFlightFor(doFetch: Fetcher): Map<string, Promise<unknown>> {
	let map = inFlightByFetch.get(doFetch);
	if (!map) {
		map = new Map();
		inFlightByFetch.set(doFetch, map);
	}
	return map;
}

/**
 * Throws `ApiError` on failure rather than returning null, so callers can tell
 * "the season has no races" apart from "the request failed".
 */
async function fetchWithCache<T>(
	endpoint: string,
	cacheKey: string,
	options: RequestOptions = {}
): Promise<T> {
	const cached = getFromCache<T>(cacheKey);
	if (cached !== null) return cached;

	const inFlight = inFlightFor(options.fetch ?? globalThis.fetch);
	const pending = inFlight.get(cacheKey);
	if (pending) return pending as Promise<T>;

	const request = fetchUncached<T>(endpoint, options).then((data) => {
		saveToCache(cacheKey, data);
		return data;
	});

	inFlight.set(cacheKey, request);
	try {
		return await request;
	} finally {
		inFlight.delete(cacheKey);
	}
}

async function fetchUncached<T>(endpoint: string, options: RequestOptions): Promise<T> {
	const doFetch = options.fetch ?? globalThis.fetch;

	let response: Response;
	try {
		response = await doFetch(`${BASE_URL}${endpoint}`);
	} catch (cause) {
		throw new ApiError(`Could not reach the F1 API (${endpoint})`, { cause });
	}

	if (!response.ok) {
		// Do not read response headers here: during server rendering SvelteKit
		// throws on any not allowed by `filterSerializedResponseHeaders`, which
		// would turn a rate limit into a 500.
		throw new ApiError(
			response.status === 429
				? 'The F1 API rate limit was hit. Please try again shortly.'
				: `The F1 API returned ${response.status} for ${endpoint}`,
			{ status: response.status }
		);
	}

	return (await response.json()) as T;
}

function buildCacheKey(...parts: (string | number)[]): string {
	return parts.join('_');
}

/* eslint-disable @typescript-eslint/no-explicit-any --
   Walks an arbitrary path through an untyped JSON payload; the cast to T[] at
   the end is the boundary where callers reassert the shape. */
function extractErgastList<T>(data: any, path: string[]): T[] {
	if (!data) return [];
	let current: any = data.MRData;
	for (const key of path) {
		current = current?.[key];

		if (current === undefined || current === null) return [];
	}
	return Array.isArray(current) ? current : [];
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export interface Driver {
	driverId: string;
	givenName: string;
	familyName: string;
	dateOfBirth: string;
	nationality: string;
	permanentNumber?: string;
	code?: string;
	/** Absent for reserve and test drivers, who the API still lists as current. */
	url?: string;
}

export interface Team {
	constructorId: string;
	name: string;
}

export interface Standing {
	position: string;
	points: string;
	wins: string;
	Driver: Driver;
	/** Every team raced for this season, oldest first -- see `withCurrentTeams`. */
	Constructors: Team[];
}

export type StandingWithTeam = Standing & { team?: Team };

export interface ConstructorStanding {
	position: string;
	points: string;
	wins: string;
	Constructor: Team;
}

/** A session's start; `time` is UTC and missing until it has been announced. */
export interface SessionStart {
	date: string;
	time?: string;
}

/** One car's result in a race or sprint. */
export interface RaceResult {
	position: string;
	points: string;
	Driver: Driver;
	Constructor: Team;
	Time?: { time: string };
	status: string;
	laps: string;
	grid: string;
	FastestLap?: {
		rank?: string;
	};
}

/** Q2 and Q3 are missing for drivers knocked out before them. */
export interface QualifyingResult {
	position: string;
	Driver: Driver;
	Constructor: Team;
	Q1?: string;
	Q2?: string;
	Q3?: string;
}

export interface Race {
	season: string;
	round: string;
	raceName: string;
	Circuit: {
		circuitId: string;
		circuitName: string;
		Location: {
			locality: string;
			country: string;
		};
	};
	date: string;
	time?: string;
	// Weekend sessions, present on the season schedule but not on results.
	FirstPractice?: SessionStart;
	SecondPractice?: SessionStart;
	ThirdPractice?: SessionStart;
	SprintShootout?: SessionStart;
	SprintQualifying?: SessionStart;
	Sprint?: SessionStart;
	Qualifying?: SessionStart;
	Results?: RaceResult[];
	SprintResults?: RaceResult[];
	QualifyingResults?: QualifyingResult[];
}

// A single entry of a lap's `Timings` array. Note the API returns `driverId`
// here and carries the lap number on the enclosing `Laps[].number`, not here.
export interface LapTiming {
	driverId: string;
	position: string;
	time: string;
}

export interface Lap {
	number: string;
	Timings: LapTiming[];
}

export interface SeasonStats {
	wins: number;
	podiums: number;
	poles: number;
	fastestLaps: number;
	totalPoints: number;
	totalRaces: number;
	championshipPosition: string;
	championshipPoints: string;
	season: number;
	note?: string;
}

export interface DriverStats {
	wins: number;
	podiums: number;
	poles: number;
	fastestLaps: number;
	totalPoints: number;
}

export interface CurrentSeason {
	season: number;
	/** The season's schedule, so callers need not request it again. */
	races: Race[];
	/** Whether the first race has started. */
	started: boolean;
}

/**
 * The newest season with a published schedule.
 *
 * The API's own `current` is just today's calendar year. Between 1 January and
 * the new schedule being added that year is empty, and `current/last/...`
 * returns 404 -- so the season is resolved here and always requested by number.
 */
export async function getCurrentSeason(
	options: RequestOptions = {},
	now: Date = new Date()
): Promise<CurrentSeason> {
	let season = now.getUTCFullYear();
	let races = await getRaces(season, options);
	if (races.length === 0) {
		season -= 1;
		races = await getRaces(season, options);
	}

	const first = races[0];
	const started =
		first !== undefined && new Date(`${first.date}T${first.time ?? '00:00:00Z'}`) <= now;
	return { season, races, started };
}

// Get driver standings for a season
export async function getDriverStandings(
	season: string | number,
	round: string | number = 'last',
	options: RequestOptions = {}
) {
	const cacheKey = buildCacheKey('driver_standings', season.toString(), round.toString());
	const data = await fetchWithCache(`/${season}/${round}/driverStandings.json`, cacheKey, options);

	const standings = extractErgastList<Standing>(data, [
		'StandingsTable',
		'StandingsLists',
		'0',
		'DriverStandings'
	]);
	return standings;
}

/**
 * Adds the team each driver races for now. The API lists a driver's teams in
 * the order they joined, so after a mid-season move the first is the old one --
 * and the last is wrong too for someone who stood in elsewhere and came back.
 * The latest race settles it, and is only requested when somebody has moved.
 */
export async function withCurrentTeams(
	standings: Standing[],
	season: string | number,
	options: RequestOptions = {}
): Promise<StandingWithTeam[]> {
	const moved = standings.some((standing) => standing.Constructors.length > 1);
	// The team is a detail: if this fails, the standings are still worth showing.
	const latest = moved
		? await getRaceResults(season, 'last', options).catch(() => undefined)
		: undefined;
	const latestTeam = new Map(latest?.Results?.map((r) => [r.Driver.driverId, r.Constructor]));

	return standings.map((standing) => ({
		...standing,
		team: latestTeam.get(standing.Driver.driverId) ?? standing.Constructors.at(-1)
	}));
}

// Get constructor standings for a season
export async function getConstructorStandings(
	season: string | number,
	round: string | number = 'last',
	options: RequestOptions = {}
) {
	const cacheKey = buildCacheKey('constructor_standings', season.toString(), round.toString());
	const data = await fetchWithCache(
		`/${season}/${round}/constructorStandings.json`,
		cacheKey,
		options
	);

	return extractErgastList<ConstructorStanding>(data, [
		'StandingsTable',
		'StandingsLists',
		'0',
		'ConstructorStandings'
	]);
}

/**
 * Each team's drivers, keyed by constructorId, in championship order. A driver
 * who raced for two teams appears under both, and their points cover the whole
 * season, so those must not be shown as points scored for the team.
 */
export function driversByConstructor(standings: Standing[]): Map<string, Driver[]> {
	const teams = new Map<string, Driver[]>();
	for (const { Driver, Constructors } of standings) {
		for (const { constructorId } of Constructors) {
			teams.set(constructorId, [...(teams.get(constructorId) ?? []), Driver]);
		}
	}
	return teams;
}

// Get all drivers for a season
export async function getDrivers(season: string | number, options: RequestOptions = {}) {
	const cacheKey = buildCacheKey('drivers', season.toString());
	const data = await fetchWithCache(`/${season}/drivers.json?limit=100`, cacheKey, options);

	return extractErgastList<Driver>(data, ['DriverTable', 'Drivers']);
}

// Get specific driver details
export async function getDriver(driverId: string, options: RequestOptions = {}) {
	const cacheKey = buildCacheKey('driver', driverId);
	const data = await fetchWithCache(
		`/drivers/${encodeURIComponent(driverId)}.json`,
		cacheKey,
		options
	);

	const drivers = extractErgastList<Driver>(data, ['DriverTable', 'Drivers']);
	return drivers[0];
}

// Get a driver's results for a season
export async function getDriverResults(
	driverId: string,
	season: string | number,
	options: RequestOptions = {}
) {
	const cacheKey = buildCacheKey('driver_results', driverId, season.toString());
	const data = await fetchWithCache(
		`/${season}/drivers/${encodeURIComponent(driverId)}/results.json?limit=100`,
		cacheKey,
		options
	);

	return extractErgastList<Race>(data, ['RaceTable', 'Races']);
}

export async function getRaces(season: string | number, options: RequestOptions = {}) {
	const cacheKey = buildCacheKey('races', season.toString());
	const data = await fetchWithCache(`/${season}.json?limit=100`, cacheKey, options);

	return extractErgastList<Race>(data, ['RaceTable', 'Races']);
}

// The season schedule endpoint never includes `Results`, so winners have to
// come from the position-filtered endpoint. Filtering to P1 keeps this to a
// single request per season instead of one per round.
export async function getSeasonWinners(season: string | number, options: RequestOptions = {}) {
	const cacheKey = buildCacheKey('season_winners', season.toString());
	const data = await fetchWithCache(`/${season}/results/1.json?limit=100`, cacheKey, options);

	return extractErgastList<Race>(data, ['RaceTable', 'Races']);
}

// Season schedule with each completed round's winner merged in, for list views.
// Pass `schedule` when it is already loaded, to save requesting it twice.
export async function getRacesWithWinners(
	season: string | number,
	options: RequestOptions = {},
	schedule?: Race[]
): Promise<Race[]> {
	const [races, winners] = await Promise.all([
		schedule ?? getRaces(season, options),
		getSeasonWinners(season, options)
	]);

	const winnerByRound = new Map(
		winners.flatMap((w) => {
			const result = w.Results?.[0];
			return result ? [[w.round, result] as const] : [];
		})
	);

	return races.map((race) => {
		const winner = winnerByRound.get(race.round);
		return winner ? { ...race, Results: [winner] } : race;
	});
}

// Get specific race results
export async function getRaceResults(
	season: string | number,
	round: string | number,
	options: RequestOptions = {}
) {
	const cacheKey = buildCacheKey('race_results', season.toString(), round.toString());
	const data = await fetchWithCache(`/${season}/${round}/results.json`, cacheKey, options);
	const races = extractErgastList<Race>(data, ['RaceTable', 'Races']);

	return races[0];
}

// Get qualifying results for a race weekend, in classified order
export async function getQualifyingResults(
	season: string | number,
	round: string | number,
	options: RequestOptions = {}
): Promise<QualifyingResult[]> {
	const cacheKey = buildCacheKey('qualifying_results', season.toString(), round.toString());
	const data = await fetchWithCache(`/${season}/${round}/qualifying.json`, cacheKey, options);
	const races = extractErgastList<Race>(data, ['RaceTable', 'Races']);

	return races[0]?.QualifyingResults ?? [];
}

// Get sprint results; empty for weekends without a sprint
export async function getSprintResults(
	season: string | number,
	round: string | number,
	options: RequestOptions = {}
): Promise<RaceResult[]> {
	const cacheKey = buildCacheKey('sprint_results', season.toString(), round.toString());
	const data = await fetchWithCache(`/${season}/${round}/sprint.json`, cacheKey, options);
	const races = extractErgastList<Race>(data, ['RaceTable', 'Races']);

	return races[0]?.SprintResults ?? [];
}

// Schedule entry for one round, which exists before the race has any results.
export async function getScheduledRace(
	season: string | number,
	round: string | number,
	options: RequestOptions = {}
): Promise<Race | undefined> {
	const races = await getRaces(season, options);
	return races.find((race) => Number(race.round) === Number(round));
}

// Get lap times for a specific driver in a race
export async function getDriverLapTimes(
	season: string | number,
	round: string | number,
	driverId: string,
	options: RequestOptions = {}
) {
	const cacheKey = buildCacheKey('lap_times', season.toString(), round.toString(), driverId);
	// jolpica silently clamps `limit` to 100; no F1 race exceeds 100 laps.
	const data = await fetchWithCache(
		`/${season}/${round}/drivers/${encodeURIComponent(driverId)}/laps.json?limit=100`,
		cacheKey,
		options
	);
	const laps = extractErgastList<Lap>(data, ['RaceTable', 'Races', '0', 'Laps']);
	return laps.flatMap((lap) => lap.Timings ?? []);
}

/**
 * Whether a result status means the car reached the flag. Lapped cars are
 * reported as "Lapped" in recent seasons but "+1 Lap", "+2 Laps"... in older ones.
 */
export function isFinisher(status: string): boolean {
	return status === 'Finished' || status === 'Lapped' || /^\+\d+ Laps?$/.test(status);
}

export function calculateDriverStats(races: Race[]): DriverStats {
	let wins = 0;
	let podiums = 0;
	let poles = 0;
	let fastestLaps = 0;
	let totalPoints = 0;
	races.forEach((race) => {
		const result = race.Results?.[0];
		if (result) {
			const position = parseInt(result.position, 10);
			const points = parseFloat(result.points);
			if (position === 1) wins++;
			if (position <= 3) podiums++;
			totalPoints += points;
			if (result.grid === '1') poles++;
			if (result.FastestLap?.rank === '1') fastestLaps++;
		}
	});
	return { wins, podiums, poles, fastestLaps, totalPoints };
}

// Helper to format lap time string to seconds
export function lapTimeToSeconds(timeStr: string): number {
	const parts = timeStr.split(':');
	if (parts.length === 2) {
		const minutes = Number.parseInt(parts[0]);
		const seconds = Number.parseFloat(parts[1]);
		return minutes * 60 + seconds;
	}
	return Number.parseFloat(timeStr);
}

export async function getDriverCurrentStats(
	driverId: string,
	{ season, started }: Pick<CurrentSeason, 'season' | 'started'>,
	options: RequestOptions = {}
): Promise<SeasonStats> {
	const cacheKey = buildCacheKey('driver_stats', driverId, season);
	const cached = getFromCache<SeasonStats>(cacheKey);
	if (cached) {
		return cached;
	}

	// These two requests are independent; awaiting them in series doubled the
	// time to first paint on a driver page.
	const [results, standings] = await Promise.all([
		getDriverResults(driverId, season, options),
		getDriverStandings(season, 'last', options)
	]);

	const stats = calculateDriverStats(results);
	const driverStanding = standings.find((s: Standing) => s.Driver.driverId === driverId);

	// No results means different things before and after the season opener: old
	// race pages link to drivers who have since left the sport.
	const emptyNote = started
		? `No races in the ${season} season`
		: `Pre-season for ${season}: No races completed yet.`;

	const seasonStats: SeasonStats = {
		...stats,
		totalRaces: results.length,
		championshipPosition: driverStanding?.position ?? 'N/A',
		championshipPoints: driverStanding?.points ?? '0',
		season,
		note: results.length === 0 ? emptyNote : undefined
	};

	saveToCache(cacheKey, seasonStats);
	return seasonStats;
}
