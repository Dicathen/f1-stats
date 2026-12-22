import { getCurrentSeason, getRacesWithWinners } from '#lib/api/jolpica.ts';
import { toHttpError } from '#lib/api/errors.ts';
import type { PageLoad } from './$types';

const EARLIEST_SEASON = 2020;

export const load: PageLoad = async ({ url, fetch }) => {
	// Driving the season from the URL lets SvelteKit serialise navigations, which
	// removes the out-of-order response bug the old click handler had.
	const requested = Number(url.searchParams.get('season'));

	try {
		const current = await getCurrentSeason({ fetch });
		const seasons = Array.from(
			{ length: current.season - EARLIEST_SEASON + 1 },
			(_, i) => current.season - i
		);
		const season = seasons.includes(requested) ? requested : current.season;
		const schedule = season === current.season ? current.races : undefined;

		return {
			season,
			seasons,
			currentSeason: current.season,
			races: await getRacesWithWinners(season, { fetch }, schedule)
		};
	} catch (cause) {
		toHttpError(cause);
	}
};
