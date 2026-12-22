import { error } from '@sveltejs/kit';
import { getRaceResults, getScheduledRace } from '#lib/api/jolpica.ts';
import { toHttpError } from '#lib/api/errors.ts';
import type { PageLoad } from './$types';

/** Race ids are "<season>-<round>", e.g. "2024-1". */
const RACE_ID = /^(\d{4})-(\d{1,2})$/;

export const load: PageLoad = async ({ params, fetch }) => {
	const match = RACE_ID.exec(params.id ?? '');
	if (!match) error(404, `"${params.id}" is not a valid race id`);

	const [, season, round] = match;

	try {
		// A round has no results entry until it has been run, so fall back to the
		// schedule; the race list links to upcoming rounds too.
		const race =
			(await getRaceResults(season, round, { fetch })) ??
			(await getScheduledRace(season, round, { fetch }));
		if (!race) error(404, `There is no round ${round} in the ${season} season`);

		return { race, season, round };
	} catch (cause) {
		toHttpError(cause);
	}
};
