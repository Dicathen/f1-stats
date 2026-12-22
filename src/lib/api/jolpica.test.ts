import { describe, expect, it } from 'vitest';
import {
	calculateDriverStats,
	getCurrentSeason,
	getRaces,
	isFinisher,
	lapTimeToSeconds,
	type Race
} from './jolpica';

/** A fetch that knows only the given seasons; any other year has no races. */
function scheduleFetch(schedules: Record<string, Array<Partial<Race>>>): typeof fetch {
	return async (input) => {
		const year = /\/f1\/(\d{4})\.json/.exec(String(input))?.[1] ?? '';
		return Response.json({ MRData: { RaceTable: { Races: schedules[year] ?? [] } } });
	};
}

describe('getCurrentSeason', () => {
	const opener2026 = { season: '2026', round: '1', date: '2026-03-08', time: '04:00:00Z' };
	const opener2027 = { season: '2027', round: '1', date: '2027-03-07', time: '04:00:00Z' };

	it('stays on last season until the new schedule is published', async () => {
		const fetch = scheduleFetch({ 2026: [opener2026] });
		const current = await getCurrentSeason({ fetch }, new Date('2027-01-01T00:00:00Z'));
		expect(current).toMatchObject({ season: 2026, started: true });
	});

	it('moves on once the new schedule exists, before the first race', async () => {
		const fetch = scheduleFetch({ 2026: [opener2026], 2027: [opener2027] });
		const current = await getCurrentSeason({ fetch }, new Date('2027-02-01T00:00:00Z'));
		expect(current).toMatchObject({ season: 2027, started: false });
	});

	it('counts the season as started from the first race', async () => {
		const fetch = scheduleFetch({ 2026: [opener2026] });
		const at = async (time: string) => (await getCurrentSeason({ fetch }, new Date(time))).started;
		expect(await at('2026-03-08T03:59:00Z')).toBe(false);
		expect(await at('2026-03-08T04:00:00Z')).toBe(true);
	});
});

describe('request failures', () => {
	it('reports a rate limit without reading headers, which SvelteKit forbids', async () => {
		const response = new Response(null, { status: 429 });
		response.headers.get = () => {
			throw new Error('Failed to get response header');
		};
		await expect(getRaces(2026, { fetch: async () => response })).rejects.toMatchObject({
			name: 'ApiError',
			isRateLimited: true
		});
	});
});

describe('isFinisher', () => {
	it.each(['Finished', 'Lapped', '+1 Lap', '+3 Laps', '+12 Laps'])('accepts %s', (status) => {
		expect(isFinisher(status)).toBe(true);
	});
	it.each(['Retired', 'Wheel nut', 'Disqualified', 'Did not start'])('rejects %s', (status) => {
		expect(isFinisher(status)).toBe(false);
	});
});

describe('lapTimeToSeconds', () => {
	it('parses minutes and plain seconds', () => {
		expect(lapTimeToSeconds('1:18.591')).toBeCloseTo(78.591);
		expect(lapTimeToSeconds('59.5')).toBeCloseTo(59.5);
	});
});

describe('calculateDriverStats', () => {
	it('totals a season, skipping rounds without a result', () => {
		const race = (position: string, points: string, grid: string, rank: string) =>
			({ Results: [{ position, points, grid, FastestLap: { rank } }] }) as unknown as Race;
		expect(
			calculateDriverStats([race('1', '25', '1', '1'), race('3', '15', '2', '4'), {} as Race])
		).toEqual({ wins: 1, podiums: 2, poles: 1, fastestLaps: 1, totalPoints: 40 });
	});
});
