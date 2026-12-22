import { describe, expect, it } from 'vitest';
import { getSeriesStyles, getTeamColor } from './team-colors';

describe('getTeamColor', () => {
	// Every constructor in the seasons the site offers, as the API names them.
	it.each([
		'Alfa Romeo',
		'AlphaTauri',
		'Alpine F1 Team',
		'Aston Martin',
		'Audi',
		'Cadillac F1 Team',
		'Ferrari',
		'Haas F1 Team',
		'McLaren',
		'Mercedes',
		'RB F1 Team',
		'Racing Point',
		'Red Bull',
		'Renault',
		'Sauber',
		'Williams'
	])('has a colour for %s', (name) => {
		expect(getTeamColor(name)).toBeDefined();
	});
});

describe('getSeriesStyles', () => {
	it('separates teammates', () => {
		const [first, second, third] = getSeriesStyles(['Mercedes', 'Mercedes', 'Ferrari']);
		expect(first).toEqual({ color: getTeamColor('Mercedes'), dashed: false });
		expect(second.color).not.toBe(first.color);
		expect(second.dashed).toBe(true);
		expect(third).toEqual({ color: getTeamColor('Ferrari'), dashed: false });
	});

	it('separates different teams with near-identical colours', () => {
		expect(getSeriesStyles(['Ferrari', 'Audi'])[1].dashed).toBe(true);
	});

	it('still colours unknown teams', () => {
		expect(getSeriesStyles(['Unknown GP'])[0].color).toMatch(/^rgb/);
	});
});
