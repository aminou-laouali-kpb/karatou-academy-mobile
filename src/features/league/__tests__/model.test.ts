import { parseLeague, parseMembers, tierKey, timeLeft } from '../model';

describe('parseLeague', () => {
  it('lit le classement du groupe', () => {
    const league = parseLeague({
      unlocked: true,
      joined: true,
      ends_at: '2026-12-07T00:00:00+00:00',
      tier: 2,
      group_size: 12,
      zones_active: true,
      members: [
        { rank: 2, display_name: 'Awa D.', avatar_url: null, country: 'Niger', hidden: false, weekly_xp: 80, is_me: true, zone: 'promotion' },
        { rank: 1, display_name: null, avatar_url: null, country: null, hidden: true, weekly_xp: 120, is_me: false, zone: 'promotion' },
        { rank: 12, display_name: 'Ibra S.', hidden: false, weekly_xp: 0, is_me: false, zone: 'demotion' },
      ],
    })!;
    expect(league.tier).toBe(2);
    expect(league.zonesActive).toBe(true);
    expect(league.members.map((m) => m.rank)).toEqual([1, 2, 12]);
    expect(league.members[0]?.displayName).toBeNull();
    expect(league.members[1]).toMatchObject({ displayName: 'Awa D.', isMe: true, zone: 'promotion', country: 'Niger' });
    expect(league.members[2]?.zone).toBe('demotion');
  });

  it('gère une ligue verrouillée et une réponse inattendue', () => {
    expect(parseLeague({ unlocked: false, joined: false, tier: 1, members: [] })).toMatchObject({
      unlocked: false,
      joined: false,
      members: [],
    });
    expect(parseLeague(null)).toBeNull();
  });

  it('masque un profil caché même si le nom est présent', () => {
    expect(parseMembers([{ rank: 1, display_name: 'X', hidden: true, zone: 'weird' }, 'bad'])).toEqual([
      { rank: 1, displayName: null, avatarUrl: null, country: null, weeklyXp: 0, isMe: false, zone: 'stay' },
    ]);
  });
});

describe('tiers et compte à rebours', () => {
  it('borne le tier', () => {
    expect(tierKey(1)).toBe('bronze');
    expect(tierKey(5)).toBe('diamond');
    expect(tierKey(9)).toBe('diamond');
    expect(tierKey(0)).toBe('bronze');
  });
  it('découpe le temps restant', () => {
    const now = new Date('2026-12-04T10:00:00Z');
    expect(timeLeft('2026-12-07T00:00:00Z', now)).toEqual({ days: 2, hours: 14 });
    expect(timeLeft('2026-12-01T00:00:00Z', now)).toEqual({ days: 0, hours: 0 });
    expect(timeLeft(null, now)).toBeNull();
    expect(timeLeft('nope', now)).toBeNull();
  });
});
