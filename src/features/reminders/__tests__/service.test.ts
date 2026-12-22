import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import i18n from '@/i18n';

import { applyReminderPlan, clearReminders, requestReminderPermission } from '../service';

const mockCalls: string[] = [];
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(async () => {
    mockCalls.push('permission');
    return { status: 'granted' };
  }),
  setNotificationChannelAsync: jest.fn(async (id: string) => void mockCalls.push(`canal ${id}`)),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => void mockCalls.push('annule')),
  scheduleNotificationAsync: jest.fn(async (r: { identifier: string }) => void mockCalls.push(r.identifier)),
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const permission = (status: string, canAskAgain = true) =>
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ status, canAskAgain } as never);

const initialOS = Platform.OS;
const setOS = (os: string) => Object.defineProperty(Platform, 'OS', { value: os, configurable: true });

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => {
  mockCalls.length = 0;
  jest.clearAllMocks();
  setOS('android');
});
afterAll(() => setOS(initialOS));

describe('requestReminderPermission', () => {
  it('crée les deux canaux Android avant de demander la permission', async () => {
    permission('undetermined');
    await expect(requestReminderPermission()).resolves.toBe('granted');
    expect(mockCalls).toEqual(['canal reminders', 'canal courses', 'permission']);
  });

  it('ne crée aucun canal sur iOS', async () => {
    setOS('ios');
    permission('undetermined');
    await requestReminderPermission();
    expect(mockCalls).toEqual(['permission']);
  });

  it('ne redemande pas une permission donnée, ou refusée pour de bon', async () => {
    permission('granted');
    await expect(requestReminderPermission()).resolves.toBe('granted');
    permission('denied', false);
    await expect(requestReminderPermission()).resolves.toBe('denied');
    expect(mockCalls).toEqual([]);
  });

  it('rend le refus de l’apprenant', async () => {
    permission('undetermined');
    jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValueOnce({ status: 'denied' } as never);
    await expect(requestReminderPermission()).resolves.toBe('denied');
  });
});

describe('applyReminderPlan', () => {
  const date = new Date(2026, 10, 30, 19);

  it('retire les anciens rappels avant de programmer ceux du plan', async () => {
    await applyReminderPlan([
      { id: 'daily-1', kind: 'daily', date },
      { id: 'streak-1', kind: 'streak', date, streak: 4 },
    ]);
    expect(mockCalls).toEqual(['annule', 'canal reminders', 'canal courses', 'daily-1', 'streak-1']);
    const [daily, streak] = jest.mocked(Notifications.scheduleNotificationAsync).mock.calls.map(([r]) => r);
    expect(daily).toMatchObject({
      content: { data: { url: '/home' } },
      trigger: { type: 'date', date, channelId: 'reminders' },
    });
    expect(streak!.content).toMatchObject({ data: { url: '/streak' } });
    expect(streak!.content.body).toContain('4 jours');
  });

  it('nomme la prochaine leçon dans le rappel quotidien', async () => {
    await applyReminderPlan([{ id: 'daily-1', kind: 'daily', date }], {
      title: 'Excel',
      moduleSlug: 'excel',
    });
    const [reminder] = jest.mocked(Notifications.scheduleNotificationAsync).mock.calls[0]!;
    expect(reminder.content.body).toContain('Excel');
    expect(reminder.content.data).toEqual({ url: '/module/excel' });
  });

  it('un plan vide ou une déconnexion retirent tout', async () => {
    await applyReminderPlan([]);
    await clearReminders();
    expect(mockCalls).toEqual(['annule', 'annule']);
  });
});
