// Official F1 team colours; teams no longer racing keep their last livery's.
export const teamColors: Record<string, string> = {
	mercedes: 'rgb(0, 215, 182)',
	'red bull': 'rgb(71, 129, 215)',
	ferrari: 'rgb(237, 17, 49)',
	mclaren: 'rgb(244, 118, 0)',
	alpine: 'rgb(0, 161, 232)',
	rb: 'rgb(108, 152, 255)', // Racing Bulls
	'racing bulls': 'rgb(108, 152, 255)',
	'aston martin': 'rgb(34, 153, 113)',
	williams: 'rgb(24, 104, 219)',
	'kick sauber': 'rgb(1, 192, 14)',
	sauber: 'rgb(1, 192, 14)',
	haas: 'rgb(156, 159, 162)',
	audi: 'rgb(245, 5, 55)',
	cadillac: 'rgb(144, 144, 144)',
	alphatauri: 'rgb(94, 143, 170)',
	'alfa romeo': 'rgb(201, 45, 75)',
	renault: 'rgb(255, 245, 0)',
	'racing point': 'rgb(245, 150, 200)'
};

export function getTeamColor(constructorName?: string): string | undefined {
	if (!constructorName) return undefined;

	const normalizedName = constructorName.toLowerCase();

	// Direct match
	if (teamColors[normalizedName]) {
		return teamColors[normalizedName];
	}

	// Partial match (e.g., "Mercedes-AMG" matches "mercedes")
	for (const [key, color] of Object.entries(teamColors)) {
		if (normalizedName.includes(key)) {
			return color;
		}
	}

	return undefined;
}

export interface SeriesStyle {
	color: string;
	/** Set when the colour alone would be too close to an earlier series. */
	dashed: boolean;
}

/** For teams without a colour above. */
const FALLBACK_COLORS = ['rgb(139, 92, 246)', 'rgb(132, 204, 22)', 'rgb(236, 72, 153)'];

/** RGB distance below which two lines are hard to tell apart on one chart. */
const MIN_DISTANCE = 60;

const channels = (color: string) => (color.match(/\d+/g) ?? []).map(Number);

function distance(a: string, b: string): number {
	const other = channels(b);
	return Math.hypot(...channels(a).map((value, i) => value - other[i]));
}

/** Mixes a colour towards white. */
function lighten(color: string, amount: number): string {
	return `rgb(${channels(color)
		.map((value) => Math.round(value + (255 - value) * amount))
		.join(', ')})`;
}

/**
 * One style per chart series, in order. Teammates share a team colour, and some
 * teams' colours nearly match, so a repeat is lightened and drawn dashed.
 */
export function getSeriesStyles(constructorNames: string[]): SeriesStyle[] {
	const used: string[] = [];
	return constructorNames.map((name, index) => {
		const base = getTeamColor(name) ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length];
		const dashed = used.some((color) => distance(color, base) < MIN_DISTANCE);
		used.push(base);
		return { color: dashed ? lighten(base, 0.6) : base, dashed };
	});
}
