import {
	driversByConstructor,
	getConstructorStandings,
	getCurrentSeason,
	getDriverStandings
} from '#lib/api/jolpica.ts';
import { toHttpError } from '#lib/api/errors.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch }) => {
	try {
		const { season } = await getCurrentSeason({ fetch });
		const [standings, driverStandings] = await Promise.all([
			getConstructorStandings(season, 'last', { fetch }),
			getDriverStandings(season, 'last', { fetch })
		]);

		const drivers = driversByConstructor(driverStandings);
		const leaderPoints = Number(standings[0]?.points ?? 0);

		return {
			season,
			teams: standings.map((standing) => ({
				...standing,
				gap: leaderPoints - Number(standing.points),
				drivers: drivers.get(standing.Constructor.constructorId) ?? []
			}))
		};
	} catch (cause) {
		toHttpError(cause);
	}
};
