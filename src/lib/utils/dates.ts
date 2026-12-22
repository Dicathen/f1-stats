import type { Race, SessionStart } from '#lib/api/jolpica.ts';

/**
 * Formats an API date such as "2026-03-08". A bare date parses as midnight UTC,
 * so it has to be formatted in UTC as well: in the visitor's own zone it would
 * show the previous day anywhere west of Greenwich.
 */
export function formatDate(date: string, month: 'short' | 'long' = 'short'): string {
	return new Date(date).toLocaleDateString('en-US', {
		year: 'numeric',
		month,
		day: 'numeric',
		timeZone: 'UTC'
	});
}

/** "Fri, Mar 6, 01:30", or just the date when no time has been announced. */
function formatSession({ date, time }: SessionStart): string {
	return new Date(time ? `${date}T${time}` : date).toLocaleString('en-US', {
		weekday: 'short',
		month: 'short',
		day: 'numeric',
		timeZone: 'UTC',
		...(time && { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
	});
}

/** A race weekend's sessions in running order, with UTC start times. */
export function weekendSessions(race: Race): Array<{ name: string; start: string }> {
	const sessions: Array<[string, SessionStart | undefined]> = [
		['Practice 1', race.FirstPractice],
		['Practice 2', race.SecondPractice],
		['Practice 3', race.ThirdPractice],
		['Sprint Shootout', race.SprintShootout],
		['Sprint Qualifying', race.SprintQualifying],
		['Sprint', race.Sprint],
		['Qualifying', race.Qualifying],
		['Race', { date: race.date, time: race.time }]
	];

	const key = (s: SessionStart) => `${s.date}T${s.time ?? ''}`;
	return sessions
		.flatMap(([name, session]) => (session ? [{ name, session }] : []))
		.sort((a, b) => key(a.session).localeCompare(key(b.session)))
		.map(({ name, session }) => ({ name, start: formatSession(session) }));
}
