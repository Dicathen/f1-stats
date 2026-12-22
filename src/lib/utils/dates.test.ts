import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Race } from '#lib/api/jolpica.ts';
import { formatDate, weekendSessions } from './dates';

beforeAll(() => {
	vi.stubEnv('TZ', 'America/New_York');
});
afterAll(() => {
	vi.unstubAllEnvs();
});

describe('formatDate', () => {
	it('keeps the API date for visitors west of Greenwich', () => {
		// Guards the test itself: this zone really does shift a bare date.
		expect(new Date('2026-03-08').getDate()).toBe(7);
		expect(formatDate('2026-03-08')).toBe('Mar 8, 2026');
		expect(formatDate('2026-03-08', 'long')).toBe('March 8, 2026');
	});
});

describe('weekendSessions', () => {
	it('lists sprint weekends in running order, in UTC', () => {
		const sessions = weekendSessions({
			date: '2026-03-15',
			time: '07:00:00Z',
			FirstPractice: { date: '2026-03-13', time: '03:30:00Z' },
			Qualifying: { date: '2026-03-14', time: '07:00:00Z' },
			Sprint: { date: '2026-03-14', time: '03:00:00Z' },
			SprintQualifying: { date: '2026-03-13', time: '07:30:00Z' }
		} as Race);
		expect(sessions.map((s) => s.name)).toEqual([
			'Practice 1',
			'Sprint Qualifying',
			'Sprint',
			'Qualifying',
			'Race'
		]);
		expect(sessions[4].start).toBe('Sun, Mar 15, 07:00');
	});

	it('shows only the date while the time is unannounced', () => {
		expect(weekendSessions({ date: '2026-03-15' } as Race)).toEqual([
			{ name: 'Race', start: 'Sun, Mar 15' }
		]);
	});
});
