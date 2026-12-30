import { describe, expect, it } from 'vitest';
import {
  filterFavoriteGames,
  isFavorite,
  parseFavorites,
  serializeFavorites,
  sortFavoritesFirst,
  toggleFavorite,
  type FavoriteTeam,
} from '../lib/favorites';
import type { Game } from '../lib/games';

const arsenal: FavoriteTeam = { id: '10', name: 'Arsenal' };
const lakers: FavoriteTeam = { id: '20', name: 'Lakers' };

const game = (over: Partial<Game>): Game => ({
  id: 'x', league: 'Premier League', leagueId: 'eng.1',
  homeTeamId: null, awayTeamId: null, homeTeam: 'A', awayTeam: 'B',
  homeScore: null, awayScore: null, status: null, state: 'pre', startTime: null,
  isLive: false, venue: null, round: null, homeBadge: null, awayBadge: null,
  thumb: null, ...over,
});

describe('toggle/isFavorite', () => {
  it('adds then removes', () => {
    const one = toggleFavorite([], arsenal);
    expect(one).toEqual([arsenal]);
    expect(isFavorite(one, '10')).toBe(true);
    expect(isFavorite(one, '99')).toBe(false);
    expect(isFavorite(one, null)).toBe(false);
    expect(toggleFavorite(one, arsenal)).toEqual([]);
    expect(toggleFavorite(one, lakers)).toEqual([arsenal, lakers]);
  });
});

describe('sortFavoritesFirst / filterFavoriteGames', () => {
  const games = [
    game({ id: '1', homeTeamId: '1', awayTeamId: '2' }),
    game({ id: '2', homeTeamId: '3', awayTeamId: '10' }), // favorite away
    game({ id: '3', homeTeamId: '4', awayTeamId: '5' }),
    game({ id: '4', homeTeamId: '10', awayTeamId: '6' }), // favorite home
  ];
  it('pins favorite games first, stable within groups', () => {
    expect(sortFavoritesFirst(games, [arsenal]).map((g) => g.id)).toEqual(['2', '4', '1', '3']);
    expect(sortFavoritesFirst(games, []).map((g) => g.id)).toEqual(['1', '2', '3', '4']);
  });
  it('filters to favorite games only', () => {
    expect(filterFavoriteGames(games, [arsenal]).map((g) => g.id)).toEqual(['2', '4']);
    expect(filterFavoriteGames(games, [])).toEqual([]);
  });
});

describe('parse/serialize', () => {
  it('round-trips', () => {
    expect(parseFavorites(serializeFavorites([arsenal, lakers]))).toEqual([arsenal, lakers]);
  });
  it('tolerates junk and dedupes', () => {
    expect(parseFavorites(null)).toEqual([]);
    expect(parseFavorites('not json')).toEqual([]);
    expect(parseFavorites('{"id":"1"}')).toEqual([]);
    expect(
      parseFavorites(JSON.stringify([arsenal, arsenal, { id: 5, name: 'Bad' }, null, 'x'])),
    ).toEqual([arsenal]);
  });
});
