import { describe, expect, it } from 'vitest';
import type { Race } from '#lib/api/jolpica.ts';
import { resultSessions } from './sessions';

const sprintWeekend = {
	date: '2026-03-15',
	Sprint: { date: '2026-03-14', time: '03:00:00Z' },
	Qualifying: { date: '2026-03-14', time: '07:00:00Z' }
} as Race;
const raced = { Results: [{}] } as Pick<Race, 'Results'>;

describe('resultSessions', () => {
	const at = (time: string) => resultSessions(sprintWeekend, new Date(time));

	it('adds sessions as the weekend goes on', () => {
		expect(at('2026-03-14T02:00:00Z')).toEqual([]);
		expect(at('2026-03-14T04:00:00Z')).toEqual(['sprint']);
		expect(at('2026-03-14T08:00:00Z')).toEqual(['qualifying', 'sprint']);
	});

	it('puts the race first once it has results', () => {
		expect(resultSessions({ ...sprintWeekend, ...raced })).toEqual([
			'race',
			'qualifying',
			'sprint'
		]);
	});

	it('has no sprint on a normal weekend', () => {
		expect(resultSessions({ date: '2026-03-08', ...raced } as Race)).toEqual([
			'race',
			'qualifying'
		]);
	});
});
