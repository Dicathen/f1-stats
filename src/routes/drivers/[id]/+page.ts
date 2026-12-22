import { error } from '@sveltejs/kit';
import {
	getCurrentSeason,
	getDriver,
	getDriverCurrentStats,
	getDriverResults
} from '#lib/api/jolpica.ts';
import { getDriverPhoto } from '#lib/api/wikipedia.ts';
import { toHttpError } from '#lib/api/errors.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ params, fetch }) => {
	const driverId = params.id;
	if (!driverId) error(404, 'Driver not found');

	try {
		const current = await getCurrentSeason({ fetch });
		const [driver, results, stats] = await Promise.all([
			getDriver(driverId, { fetch }),
			getDriverResults(driverId, current.season, { fetch }),
			getDriverCurrentStats(driverId, current, { fetch })
		]);

		if (!driver) error(404, `No driver found for "${driverId}"`);

		const completed = results.filter((race) => race.Results && race.Results.length > 0);

		// Resolves to null when there is no freely-licensed portrait; the page
		// falls back to the number badge, so this never blocks the load.
		const photo = await getDriverPhoto(driver.url, { fetch });

		return {
			driver,
			stats,
			photo,
			recentResults: completed.slice(-5).reverse()
		};
	} catch (cause) {
		toHttpError(cause);
	}
};
