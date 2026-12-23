import type { Race, SessionStart } from '#lib/api/jolpica.ts';

export type ResultSession = 'race' | 'qualifying' | 'sprint';

/** An unannounced time counts as the end of the day, so nothing shows too early. */
function hasStarted(session: SessionStart | undefined, now: Date): boolean {
	return !!session && new Date(`${session.date}T${session.time ?? '23:59:59Z'}`) <= now;
}

/**
 * The sessions of a weekend that can have results, main one first. Qualifying
 * and the sprint are over before the race, so they may be all there is.
 */
export function resultSessions(race: Race, now: Date = new Date()): ResultSession[] {
	const raced = (race.Results?.length ?? 0) > 0;
	const sessions: ResultSession[] = [];
	if (raced) sessions.push('race');
	if (raced || hasStarted(race.Qualifying, now)) sessions.push('qualifying');
	// Only sprint weekends have a sprint in their schedule.
	if (race.Sprint && (raced || hasStarted(race.Sprint, now))) sessions.push('sprint');
	return sessions;
}
