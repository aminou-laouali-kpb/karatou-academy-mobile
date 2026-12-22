import { act, renderHook } from '@testing-library/react-native';

import { useKidsMode } from '@/features/kids/store';

import { useReminders } from '../hooks';
import type { PlannedReminder } from '../plan';
import { applyReminderPlan, clearReminders } from '../service';
import { useReminderSettings } from '../store';

let mockStatus = 'signedIn';
jest.mock('expo-router', () => ({ router: { navigate: jest.fn() } }));
jest.mock('@/lib/analytics', () => ({ track: jest.fn() }));
jest.mock('@/features/auth/store', () => ({
  useAuth: (pick: (s: unknown) => unknown) => pick({ status: mockStatus }),
}));
jest.mock('@/features/catalog/api', () => ({
  useCatalog: () => ({ data: undefined }),
  useProgress: () => ({ data: undefined }),
}));
// Série en cours, rien de fait aujourd'hui : le cas qui déclenche « ta série est en danger ».
jest.mock('@/features/gamification/api', () => ({
  useLearnerHome: () => ({
    data: { streak: { status: 'at_risk', current: 5 }, dailyGoal: { reached: false } },
  }),
}));
jest.mock('../service', () => ({
  applyReminderPlan: jest.fn(() => Promise.resolve()),
  clearReminders: jest.fn(() => Promise.resolve()),
  getReminderPermission: jest.fn(() => Promise.resolve('granted')),
  onReminderTap: jest.fn(),
  requestReminderPermission: jest.fn(),
}));

const apply = jest.mocked(applyReminderPlan);
const kinds = (plan: PlannedReminder[]) => [...new Set(plan.map((r) => r.kind))].sort();

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 10, 30, 10) });
  jest.clearAllMocks();
  mockStatus = 'signedIn';
  useKidsMode.getState().setEnabled(false);
  useReminderSettings.setState({ enabled: true, time: '12:30', permission: 'granted' });
});
afterEach(() => jest.useRealTimers());

describe('useReminders', () => {
  it('reprogramme sans série ni relance dès que le mode Kids est activé, et l’inverse', async () => {
    await renderHook(() => useReminders());
    expect(apply).toHaveBeenCalledTimes(1);
    expect(kinds(apply.mock.calls[0]![0])).toEqual(['comeback', 'daily', 'streak']);

    await act(async () => useKidsMode.getState().setEnabled(true));
    expect(apply).toHaveBeenCalledTimes(2);
    expect(kinds(apply.mock.calls[1]![0])).toEqual(['daily']);

    await act(async () => useKidsMode.getState().setEnabled(false));
    expect(apply).toHaveBeenCalledTimes(3);
    expect(kinds(apply.mock.calls[2]![0])).toEqual(['comeback', 'daily', 'streak']);
  });

  it('ne reprogramme pas un plan inchangé', async () => {
    const { rerender } = await renderHook(() => useReminders());
    await rerender(undefined);
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it('retire tout une fois déconnecté', async () => {
    mockStatus = 'signedOut';
    await renderHook(() => useReminders());
    expect(apply).not.toHaveBeenCalled();
    expect(clearReminders).toHaveBeenCalledTimes(1);
  });
});
