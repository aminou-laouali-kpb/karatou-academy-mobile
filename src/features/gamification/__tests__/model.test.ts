import {
  deviceTimezone,
  homeAt,
  levelProgress,
  localDay,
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
    expect(home.streak).toEqual({
      status: 'at_risk',
      current: 4,
      longest: 9,
      freezes: 1,
      today: '2026-11-30',
    });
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

describe('homeAt : la réponse en cache, ramenée au jour présent', () => {
  const at = (iso: string) => Date.parse(iso);
  // Niamey = UTC+1 : reçu le 30 novembre à 22 h 00, heure de l'apprenant.
  const RECEIVED = at('2026-11-30T21:00:00Z');
  const home = (streak: Record<string, unknown>) =>
    parseLearnerHome({
      ...HOME,
      streak: { ...HOME.streak, ...streak },
      daily_goal: { target: 60, earned: 60, reached: true },
    })!;
  const active = home({ status: 'active', last_active_date: '2026-11-30', freezes: 0 });

  it('ne change rien le même jour, jusqu’à minuit dans le fuseau du serveur', () => {
    expect(homeAt(active, RECEIVED, at('2026-11-30T22:59:00Z'))).toBe(active);
  });

  it('après minuit : objectif à zéro, quêtes d’hier retirées, série en danger', () => {
    const next = homeAt(active, RECEIVED, at('2026-11-30T23:00:00Z'));
    expect(next.dailyGoal).toEqual({ earned: 0, target: 60, reached: false });
    expect(next.quests).toEqual([]);
    expect(next.streak).toMatchObject({ status: 'at_risk', current: 4, today: '2026-12-01' });
    // Le reste ne dépend pas du jour.
    expect(next.totalXp).toBe(active.totalXp);
  });

  it('plusieurs jours hors ligne : les gels couvrent les jours manqués, puis la série est perdue', () => {
    const later = at('2026-12-02T10:00:00Z'); // un jour manqué (le 1er)
    expect(homeAt(active, RECEIVED, later).streak).toMatchObject({
      status: 'broken',
      current: 0,
      longest: 9,
    });
    const frozen = home({ status: 'active', last_active_date: '2026-11-30', freezes: 1 });
    expect(homeAt(frozen, RECEIVED, later).streak).toMatchObject({ status: 'at_risk', current: 4 });
    expect(homeAt(frozen, RECEIVED, at('2026-12-03T10:00:00Z')).streak.status).toBe('broken');
  });

  it('une leçon faite hors ligne garde la série en vie avant même son envoi', () => {
    const lesson = [at('2026-12-01T18:00:00Z')];
    expect(homeAt(active, RECEIVED, at('2026-12-01T19:00:00Z'), lesson).streak).toMatchObject({
      status: 'active',
      current: 5,
    });
    expect(homeAt(active, RECEIVED, at('2026-12-02T08:00:00Z'), lesson).streak).toMatchObject({
      status: 'at_risk',
      current: 5,
    });
    // Déjà comptée par le serveur (même jour) : rien de plus.
    expect(homeAt(active, RECEIVED, RECEIVED, [RECEIVED]).streak.current).toBe(4);
    // Après une série perdue, elle repart à 1.
    expect(
      homeAt(active, RECEIVED, at('2026-12-05T19:00:00Z'), [at('2026-12-05T18:00:00Z')]).streak,
    ).toMatchObject({
      status: 'active',
      current: 1,
    });
  });

  it('cache d’une version plus ancienne (sans fuseau ni dernier jour actif)', () => {
    const { timezone: _tz, ...rest } = active;
    const old = { ...rest, streak: { ...active.streak, lastActive: undefined } };
    expect(homeAt(old, RECEIVED, RECEIVED + 24 * 3600 * 1000).streak.status).toBe('at_risk');
    expect(homeAt(old, RECEIVED, RECEIVED + 48 * 3600 * 1000).streak.status).toBe('broken');
    const none = { ...old, streak: { ...old.streak, status: 'none' as const, current: 0 } };
    expect(homeAt(none, RECEIVED, RECEIVED + 48 * 3600 * 1000).streak.status).toBe('none');
  });

  it('horloge du téléphone en avance ou reculée : la date du serveur reste la référence', () => {
    const fast = at('2026-12-09T12:00:00Z');
    expect(homeAt(active, fast, fast + 60_000)).toBe(active);
    expect(homeAt(active, RECEIVED, RECEIVED - 72 * 3600 * 1000)).toBe(active);
  });

  it('localDay suit le fuseau demandé, sinon celui du téléphone', () => {
    const late = at('2026-12-31T23:30:00Z');
    expect(localDay(late, 'Africa/Niamey')).toBe('2027-01-01');
    expect(localDay(late, 'Africa/Accra')).toBe('2026-12-31');
    expect(localDay(late, 'Pas/UnFuseau')).toBe(localDay(late));
  });
});

describe('parseStreak', () => {
  it('ramène un statut inconnu à « none »', () => {
    expect(parseStreak({ status: 'weird', current: 3 }).status).toBe('none');
    expect(parseStreak(undefined)).toEqual({
      status: 'none',
      current: 0,
      longest: 0,
      freezes: 0,
      today: null,
    });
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
    {
      key: 'streak_3',
      name: { fr: 'Série de 3', en: '3-day streak' },
      description: {},
      icon: 'flame',
      category: 'consistency',
      display_order: 20,
    },
    {
      key: 'first_lesson',
      name: { fr: 'Premier pas' },
      description: { fr: 'Terminer.' },
      icon: 'footprints',
      category: 'start',
      display_order: 10,
    },
  ];
  it('trie par ordre d’affichage et marque les badges gagnés', () => {
    const badges = mergeBadges(all, [{ badge_key: 'first_lesson', earned_at: '2026-11-20T10:00:00Z' }]);
    expect(badges.map((b) => b.key)).toEqual(['first_lesson', 'streak_3']);
    expect(badges[0]?.earnedAt).toBe('2026-11-20T10:00:00Z');
    expect(badges[1]?.earnedAt).toBeNull();
  });
  it('affiche le nom dans la langue, avec repli FR', () => {
    const [first, streak] = mergeBadges(all, []) as [
      ReturnType<typeof mergeBadges>[number],
      ReturnType<typeof mergeBadges>[number],
    ];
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
