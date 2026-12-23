import {
	getConstructorStandings,
	getCurrentSeason,
	getDriverStandings,
	getRacesWithWinners,
	withCurrentTeams
} from '#lib/api/jolpica.ts';
import { toHttpError } from '#lib/api/errors.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch }) => {
	try {
		const current = await getCurrentSeason({ fetch });
		const [standings, constructors, races] = await Promise.all([
			getDriverStandings(current.season, 'last', { fetch }),
			getConstructorStandings(current.season, 'last', { fetch }),
			getRacesWithWinners(current.season, { fetch }, current.races)
		]);

		const now = Date.now();
		const completed = races.filter(
			(race) => new Date(race.date).getTime() < now || (race.Results?.length ?? 0) > 0
		);

		return {
			standings: await withCurrentTeams(standings.slice(0, 5), current.season, { fetch }),
			constructors: constructors.slice(0, 5),
			recentRaces: completed.slice(-3).reverse()
		};
	} catch (cause) {
		toHttpError(cause);
	}
};
