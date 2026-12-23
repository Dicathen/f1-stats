import { error } from '@sveltejs/kit';
import {
	getQualifyingResults,
	getRaceResults,
	getScheduledRace,
	getSprintResults
} from '#lib/api/jolpica.ts';
import { toHttpError } from '#lib/api/errors.ts';
import { resultSessions } from '#lib/utils/sessions.ts';
import type { PageLoad } from './$types';

/** Race ids are "<season>-<round>", e.g. "2024-1". */
const RACE_ID = /^(\d{4})-(\d{1,2})$/;

export const load: PageLoad = async ({ params, url, fetch }) => {
	const match = RACE_ID.exec(params.id ?? '');
	if (!match) error(404, `"${params.id}" is not a valid race id`);

	const [, season, round] = match;

	try {
		// A round has no results entry until it has been run, and only the schedule
		// says when each session is and whether the weekend has a sprint.
		const [results, scheduled] = await Promise.all([
			getRaceResults(season, round, { fetch }),
			getScheduledRace(season, round, { fetch })
		]);
		const race = scheduled && results ? { ...scheduled, ...results } : (results ?? scheduled);
		if (!race) error(404, `There is no round ${round} in the ${season} season`);

		// Only the session on show is requested, to stay within the API's rate limit.
		const sessions = resultSessions(race);
		const requested = url.searchParams.get('session');
		const session = sessions.find((name) => name === requested) ?? sessions[0];

		return {
			race,
			season,
			round,
			sessions,
			session,
			qualifying:
				session === 'qualifying' ? await getQualifyingResults(season, round, { fetch }) : [],
			sprint: session === 'sprint' ? await getSprintResults(season, round, { fetch }) : []
		};
	} catch (cause) {
		toHttpError(cause);
	}
};
