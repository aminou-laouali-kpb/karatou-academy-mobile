import {
  deviceTimezone,
  levelProgress,
  localizedText,
  mergeBadges,
  monthGrid,
  monthStart,
  parseCalendar,
  parseLearnerHome,
  parseStreak,
  xpForLevel,
} from '../model';

const HOME = {
  stats: {
    total_xp: 180,
    level: 3,
    level_floor_xp: 150,
    next_level_xp: 300,
    daily_goal_xp: 60,
    timezone: 'Africa/Niamey',
  },
  streak: { status: 'at_risk', current: 4, longest: 9, freezes: 1, today: '2026-11-30' },
  daily_goal: { date: '2026-11-30', target: 60, earned: 25, reached: false },
  quests: [
    { key: 'earn_xp_30', target: 30, progress: 25, completed: false },
    { key: 'watch_video', target: 1, progress: 1, completed: true },
  ],
  lessons_completed: 7,
  league: { unlocked: true },
  reviews_due: 2,
  badges: { earned: 3, total: 17 },
};

describe('parseLearnerHome', () => {
  it('lit la réponse de karatou_get_learner_home', () => {
    const home = parseLearnerHome(HOME)!;
    expect(home.totalXp).toBe(180);
    expect(home.level).toBe(3);
    expect(home.dailyGoalXp).toBe(60);
    expect(home.streak).toEqual({ status: 'at_risk', current: 4, longest: 9, freezes: 1, today: '2026-11-30' });
    expect(home.dailyGoal).toEqual({ earned: 25, target: 60, reached: false });
    expect(home.quests).toHaveLength(2);
    expect(home.quests[1]?.completed).toBe(true);
    expect(home.lessonsCompleted).toBe(7);
    expect(home.reviewsDue).toBe(2);
    expect(home.badges).toEqual({ earned: 3, total: 17 });
  });

  it('refuse une réponse sans statistiques', () => {
    expect(parseLearnerHome(null)).toBeNull();
    expect(parseLearnerHome({ streak: {} })).toBeNull();
    expect(parseLearnerHome({ stats: { level: 1 } })).toBeNull();
  });

  it('tolère les champs manquants', () => {
    const home = parseLearnerHome({ stats: { total_xp: 0, daily_goal_xp: 30 } })!;
    expect(home.level).toBe(1);
    expect(home.dailyGoal.target).toBe(30);
    expect(home.streak.status).toBe('none');
    expect(home.quests).toEqual([]);
    expect(home.badges).toEqual({ earned: 0, total: 0 });
  });
});

describe('parseStreak', () => {
  it('ramène un statut inconnu à « none »', () => {
    expect(parseStreak({ status: 'weird', current: 3 }).status).toBe('none');
    expect(parseStreak(undefined)).toEqual({ status: 'none', current: 0, longest: 0, freezes: 0, today: null });
  });
});

describe('parseCalendar', () => {
  it('garde les jours valides', () => {
    expect(
      parseCalendar([
        { day: '2026-11-02', active: true, frozen: false, xp: 45 },
        { day: '2026-11-03', active: false, frozen: true, xp: 0 },
        { day: 'nope', active: true },
        'garbage',
      ]),
    ).toEqual([
      { day: '2026-11-02', active: true, frozen: false, xp: 45 },
      { day: '2026-11-03', active: false, frozen: true, xp: 0 },
    ]);
    expect(parseCalendar(null)).toEqual([]);
  });
});

describe('mergeBadges', () => {
  const all = [
    { key: 'streak_3', name: { fr: 'Série de 3', en: '3-day streak' }, description: {}, icon: 'flame', category: 'consistency', display_order: 20 },
    { key: 'first_lesson', name: { fr: 'Premier pas' }, description: { fr: 'Terminer.' }, icon: 'footprints', category: 'start', display_order: 10 },
  ];
  it('trie par ordre d’affichage et marque les badges gagnés', () => {
    const badges = mergeBadges(all, [{ badge_key: 'first_lesson', earned_at: '2026-11-20T10:00:00Z' }]);
    expect(badges.map((b) => b.key)).toEqual(['first_lesson', 'streak_3']);
    expect(badges[0]?.earnedAt).toBe('2026-11-20T10:00:00Z');
    expect(badges[1]?.earnedAt).toBeNull();
  });
  it('affiche le nom dans la langue, avec repli FR', () => {
    const [first, streak] = mergeBadges(all, []) as [ReturnType<typeof mergeBadges>[number], ReturnType<typeof mergeBadges>[number]];
    expect(localizedText(streak.name, 'en')).toBe('3-day streak');
    expect(localizedText(first.name, 'ha')).toBe('Premier pas');
    expect(localizedText({}, 'ha', 'key')).toBe('key');
  });
});

describe('niveaux', () => {
  it('suit la formule 25 × n × (n − 1)', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(50);
    expect(xpForLevel(3)).toBe(150);
    expect(xpForLevel(10)).toBe(2250);
  });
  it('calcule l’avancement vers le niveau suivant', () => {
    expect(levelProgress({ totalXp: 225, level: 3, levelFloorXp: 150, nextLevelXp: 300 })).toBe(0.5);
    // Bornes absentes : la formule prend le relais.
    expect(levelProgress({ totalXp: 100, level: 2, levelFloorXp: 0, nextLevelXp: 0 })).toBe(0.5);
    expect(levelProgress({ totalXp: 999, level: 3, levelFloorXp: 150, nextLevelXp: 300 })).toBe(1);
  });
});

describe('calendrier', () => {
  it('calcule le premier jour du mois avec un décalage', () => {
    expect(monthStart('2026-11-30')).toBe('2026-11-01');
    expect(monthStart('2026-11-30', -1)).toBe('2026-10-01');
    expect(monthStart('2026-01-15', -1)).toBe('2025-12-01');
    expect(monthStart('2026-12-15', 1)).toBe('2027-01-01');
  });
  it('construit des semaines du lundi au dimanche', () => {
    // Novembre 2026 commence un dimanche : 6 cases vides avant le 1er.
    const weeks = monthGrid('2026-11-01');
    expect(weeks[0]?.slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(weeks[0]?.[6]).toEqual({ date: '2026-11-01', day: 1 });
    expect(weeks.flat().filter(Boolean)).toHaveLength(30);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    // Février 2027 : 28 jours, commence un lundi.
    const feb = monthGrid('2027-02-01');
    expect(feb).toHaveLength(4);
    expect(feb[0]?.[0]).toEqual({ date: '2027-02-01', day: 1 });
  });
});

describe('deviceTimezone', () => {
  it('garde un fuseau IANA', () => {
    expect(deviceTimezone(() => 'Africa/Niamey')).toBe('Africa/Niamey');
    expect(deviceTimezone(() => 'America/Argentina/Buenos_Aires')).toBe('America/Argentina/Buenos_Aires');
    expect(deviceTimezone(() => 'UTC')).toBe('UTC');
  });
  it('ignore une valeur absente ou bizarre', () => {
    expect(deviceTimezone(() => null)).toBeNull();
    expect(deviceTimezone(() => 'GMT+1')).toBeNull();
    expect(
      deviceTimezone(() => {
        throw new Error('no calendar');
      }),
    ).toBeNull();
  });
});
