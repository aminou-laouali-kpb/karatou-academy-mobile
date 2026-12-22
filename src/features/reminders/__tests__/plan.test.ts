import { parseTime, planComebacks, planReminders, planSignature, type ReminderHomeState } from '../plan';
import { reminderRoute } from '../routing';
import { resolveReminderPrefs } from '../store';

// Lundi 30 novembre 2026, heure locale.
const at = (day: number, h: number, m = 0) => new Date(2026, 10, day, h, m);
const home = (over: Partial<ReminderHomeState> = {}): ReminderHomeState => ({
  streakStatus: 'active',
  streakCurrent: 3,
  goalReached: false,
  ...over,
});
const summary = (plan: ReturnType<typeof planReminders>) =>
  plan.map(
    (r) =>
      `${r.kind} ${r.date.getDate()}/${r.date.getMonth() + 1} ${r.date.getHours()}:${String(r.date.getMinutes()).padStart(2, '0')}`,
  );

describe('parseTime', () => {
  it('lit HH:MM', () => {
    expect(parseTime('07:00')).toBe(420);
    expect(parseTime('21:30')).toBe(1290);
  });
  it('refuse un format invalide', () => {
    expect(parseTime('7:00')).toBeNull();
    expect(parseTime('24:00')).toBeNull();
    expect(parseTime('')).toBeNull();
  });
});

describe('planReminders', () => {
  it('rappels coupés : rien', () => {
    expect(planReminders({ enabled: false, time: '07:00', home: home(), now: at(30, 6) })).toEqual([]);
  });

  it('heure invalide : rien', () => {
    expect(planReminders({ enabled: true, time: 'nope', home: null, now: at(30, 6) })).toEqual([]);
  });

  it('un rappel quotidien par jour, à partir d’aujourd’hui si l’heure n’est pas passée', () => {
    const plan = planReminders({ enabled: true, time: '07:00', home: null, now: at(30, 6), days: 3 });
    expect(summary(plan)).toEqual(['daily 30/11 7:00', 'daily 1/12 7:00', 'daily 2/12 7:00']);
    expect(plan[0]!.id).toBe('daily-2026-11-30');
  });

  it('heure déjà passée : commence demain', () => {
    const plan = planReminders({ enabled: true, time: '07:00', home: null, now: at(30, 9), days: 2 });
    expect(summary(plan)).toEqual(['daily 1/12 7:00']);
  });

  it('objectif du jour atteint : pas de rappel aujourd’hui, les suivants restent', () => {
    const plan = planReminders({
      enabled: true,
      time: '12:30',
      home: home({ goalReached: true, streakStatus: 'active' }),
      now: at(30, 8),
      days: 2,
    });
    expect(summary(plan)).toEqual(['daily 1/12 12:30', 'streak 1/12 20:00']);
  });

  it('série en danger (rien fait aujourd’hui) : rappel à 20 h ce soir', () => {
    const plan = planReminders({
      enabled: true,
      time: '07:00',
      home: home({ streakStatus: 'at_risk', streakCurrent: 5 }),
      now: at(30, 10),
      days: 1,
    });
    expect(summary(plan)).toEqual(['streak 30/11 20:00']);
    expect(plan[0]!.streak).toBe(5);
  });

  it('série en danger mais il est déjà 20 h passées : pas de rappel de série', () => {
    const plan = planReminders({
      enabled: true,
      time: '21:00',
      home: home({ streakStatus: 'at_risk' }),
      now: at(30, 20, 30),
      days: 1,
    });
    expect(summary(plan)).toEqual(['daily 30/11 21:00']);
  });

  it('séance faite aujourd’hui : pas de rappel de série ce soir, mais demain soir', () => {
    const plan = planReminders({ enabled: true, time: '07:00', home: home(), now: at(30, 10), days: 2 });
    expect(summary(plan)).toEqual(['daily 1/12 7:00', 'streak 1/12 20:00']);
  });

  it('pas de série (none, broken ou 0 jour) : jamais de rappel de série', () => {
    for (const h of [
      home({ streakStatus: 'none', streakCurrent: 0 }),
      home({ streakStatus: 'broken', streakCurrent: 0 }),
      home({ streakStatus: 'at_risk', streakCurrent: 0 }),
    ]) {
      const plan = planReminders({ enabled: true, time: '07:00', home: h, now: at(30, 6), days: 2 });
      expect(plan.every((r) => r.kind === 'daily')).toBe(true);
    }
  });

  it('rappel du soir et série en danger le même jour : une seule relance', () => {
    const plan = planReminders({
      enabled: true,
      time: '19:00',
      home: home({ streakStatus: 'at_risk' }),
      now: at(30, 10),
      days: 2,
    });
    expect(summary(plan)).toEqual(['streak 30/11 20:00', 'daily 1/12 19:00']);
  });

  it('rappel du matin et série en danger : les deux restent', () => {
    const plan = planReminders({
      enabled: true,
      time: '12:30',
      home: home({ streakStatus: 'at_risk' }),
      now: at(30, 10),
      days: 1,
    });
    expect(summary(plan)).toEqual(['daily 30/11 12:30', 'streak 30/11 20:00']);
  });

  it('7 jours d’avance par défaut', () => {
    const plan = planReminders({ enabled: true, time: '07:00', home: null, now: at(30, 6) });
    expect(plan).toHaveLength(7);
    expect(summary(plan).at(-1)).toBe('daily 6/12 7:00');
  });
});

describe('planReminders en mode Kids', () => {
  it('garde le rappel quotidien, sans jamais parler de la série', () => {
    for (const streakStatus of ['at_risk', 'active'] as const) {
      const plan = planReminders({
        enabled: true,
        time: '19:00',
        home: home({ streakStatus }),
        now: at(30, 10),
        days: 2,
        kids: true,
      });
      expect(summary(plan)).toEqual(['daily 30/11 19:00', 'daily 1/12 19:00']);
    }
  });
});

describe('planSignature', () => {
  it('change avec la langue ou le plan', () => {
    const plan = planReminders({ enabled: true, time: '07:00', home: null, now: at(30, 6), days: 1 });
    expect(planSignature(plan, 'fr')).not.toBe(planSignature(plan, 'ha'));
    expect(planSignature(plan, 'fr')).not.toBe(planSignature([], 'fr'));
    expect(planSignature(plan, 'fr')).toBe(planSignature([...plan], 'fr'));
  });
});

describe('resolveReminderPrefs', () => {
  it('reprend la réponse de l’onboarding', () => {
    expect(resolveReminderPrefs({}, '07:00')).toEqual({ enabled: true, time: '07:00' });
  });
  it('« pas de rappel » à l’onboarding : désactivé', () => {
    expect(resolveReminderPrefs({}, null)).toEqual({ enabled: false, time: '19:00' });
  });
  it('onboarding non fait : actif à 19 h', () => {
    expect(resolveReminderPrefs({}, undefined)).toEqual({ enabled: true, time: '19:00' });
  });
  it('le choix des paramètres l’emporte', () => {
    expect(resolveReminderPrefs({ enabled: false, time: '21:00' }, '07:00')).toEqual({
      enabled: false,
      time: '21:00',
    });
  });
});

describe('relances après la semaine de rappels', () => {
  const days = (plan: ReturnType<typeof planComebacks>) =>
    plan.map(
      (r) =>
        `${r.kind} ${r.date.getDate()}/${r.date.getMonth() + 1} ${r.date.getHours()}:${String(r.date.getMinutes()).padStart(2, '0')}`,
    );

  it('relance à J+10, J+14, J+21 et J+30, à l’heure du rappel quotidien', () => {
    expect(days(planComebacks({ enabled: true, time: '19:00', now: at(30, 6) }))).toEqual([
      'comeback 9/12 19:00',
      'comeback 13/12 19:00',
      'comeback 20/12 19:00',
      'comeback 29/12 19:00',
    ]);
  });

  it('ne programme rien si les rappels sont coupés ou l’heure invalide', () => {
    expect(planComebacks({ enabled: false, time: '19:00', now: at(30, 6) })).toEqual([]);
    expect(planComebacks({ enabled: true, time: '25:00', now: at(30, 6) })).toEqual([]);
  });

  it('commence après la fenêtre des rappels quotidiens', () => {
    const daily = planReminders({ enabled: true, time: '07:00', home: null, now: at(30, 6) });
    const comeback = planComebacks({ enabled: true, time: '07:00', now: at(30, 6) });
    expect(comeback[0]!.date.getTime()).toBeGreaterThan(daily.at(-1)!.date.getTime());
    expect(new Set([...daily, ...comeback].map((r) => r.id)).size).toBe(daily.length + comeback.length);
  });
});

describe('rappel touché', () => {
  it('n’ouvre que les écrans prévus', () => {
    expect(reminderRoute({ url: '/home' })).toBe('/home');
    expect(reminderRoute({ url: '/streak' })).toBe('/streak');
    expect(reminderRoute({ url: 'https://exemple.com' })).toBeNull();
    expect(reminderRoute({ url: '/settings' })).toBeNull();
    expect(reminderRoute(null)).toBeNull();
    expect(reminderRoute('/home')).toBeNull();
  });
});
