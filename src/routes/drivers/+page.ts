import {
	getCurrentSeason,
	getDrivers,
	getDriverStandings,
	withCurrentTeams,
	type Driver,
	type StandingWithTeam
} from '#lib/api/jolpica.ts';
import { toHttpError } from '#lib/api/errors.ts';
import type { PageLoad } from './$types';

export type DriverWithStanding = Driver & { stats?: StandingWithTeam };

export const load: PageLoad = async ({ fetch }) => {
	try {
		const { season } = await getCurrentSeason({ fetch });
		const [allDrivers, standings] = await Promise.all([
			getDrivers(season, { fetch }),
			getDriverStandings(season, 'last', { fetch })
		]);

		const withTeams = await withCurrentTeams(standings, season, { fetch });
		const standingByDriver = new Map(withTeams.map((s) => [s.Driver.driverId, s]));

		const drivers: DriverWithStanding[] = allDrivers
			.filter((driver) => driver.code)
			.map((driver) => ({ ...driver, stats: standingByDriver.get(driver.driverId) }))
			.sort((a, b) => {
				const posA = a.stats ? parseInt(a.stats.position, 10) : Number.MAX_SAFE_INTEGER;
				const posB = b.stats ? parseInt(b.stats.position, 10) : Number.MAX_SAFE_INTEGER;
				return posA - posB;
			});

		return { drivers };
	} catch (cause) {
		toHttpError(cause);
	}
};
