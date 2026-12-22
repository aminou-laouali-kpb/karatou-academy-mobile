import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable } from 'react-native';

import i18n from '@/i18n';
import { storage } from '@/lib/storage';

import { ParentGate, useParentGate } from '../components';
import { useGateFailures } from '../gateStore';
import { useKidsMode } from '../store';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), canGoBack: () => true } }));

/** Réponse à la question affichée (« Combien font 7 × 13 ? »). */
function solution() {
  const label = screen.getByTestId('kids-gate-input').props.accessibilityLabel as string;
  const [a, b] = label.match(/\d+/g)!.map(Number);
  return a! * b!;
}
async function answer(value: number) {
  await fireEvent.changeText(screen.getByTestId('kids-gate-input'), String(value));
  await fireEvent.press(screen.getByTestId('kids-gate-submit'));
}

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => {
  useGateFailures.getState().reset();
  useKidsMode.getState().setEnabled(true);
});
afterEach(() => jest.useRealTimers());
afterAll(() => useKidsMode.getState().setEnabled(false));

describe('Question réservée aux parents', () => {
  it('ne passe qu’avec la bonne réponse', async () => {
    const onPass = jest.fn();
    await render(<ParentGate onPass={onPass} />);
    expect(screen.getByTestId('kids-gate-submit')).toBeDisabled();
    await answer(solution() + 1);
    expect(onPass).not.toHaveBeenCalled();
    expect(screen.getByText(/Ce n'est pas la bonne réponse/)).toBeOnTheScreen();
    await answer(solution());
    expect(onPass).toHaveBeenCalledTimes(1);
    expect(useGateFailures.getState().failures.count).toBe(0);
  });

  it('impose une pause de 30 s après trois erreurs, affichée, puis redonne la main', async () => {
    jest.useFakeTimers();
    const onPass = jest.fn();
    await render(<ParentGate onPass={onPass} />);
    for (let i = 0; i < 3; i += 1) await answer(1);
    expect(screen.getByText('Nouvel essai dans 30 s')).toBeOnTheScreen();
    expect(screen.getByTestId('kids-gate-submit')).toBeDisabled();
    expect(screen.getByTestId('kids-gate-input').props.editable).toBe(false);

    await act(async () => jest.advanceTimersByTime(12_000));
    expect(screen.getByText('Nouvel essai dans 18 s')).toBeOnTheScreen();
    await act(async () => jest.advanceTimersByTime(18_000));
    expect(screen.queryByTestId('kids-gate-pause')).toBeNull();
    await answer(solution());
    expect(onPass).toHaveBeenCalledTimes(1);
  });

  it('garde la pause après un redémarrage de l’app ou sur un autre écran', async () => {
    const lastAt = Date.now();
    storage.set('kids-gate.v1', JSON.stringify({ state: { failures: { count: 4, lastAt } }, version: 1 }));
    await useGateFailures.persist.rehydrate();
    await render(<ParentGate onPass={jest.fn()} />);
    expect(screen.getByText(/Nouvel essai dans (60|59) s/)).toBeOnTheScreen();
  });
});

describe('useParentGate', () => {
  const action = jest.fn();
  function Host() {
    const { requireParent, gate } = useParentGate();
    if (gate) return gate;
    return <Pressable testID="host" onPress={() => requireParent(action)} />;
  }
  beforeEach(() => action.mockClear());

  it('laisse passer hors mode Kids', async () => {
    useKidsMode.getState().setEnabled(false);
    await render(<Host />);
    await fireEvent.press(screen.getByTestId('host'));
    expect(action).toHaveBeenCalledTimes(1);
  });

  it('en mode Kids, n’exécute l’action qu’après la bonne réponse, puis rend l’écran', async () => {
    await render(<Host />);
    await fireEvent.press(screen.getByTestId('host'));
    expect(screen.queryByTestId('host')).toBeNull();
    await answer(1);
    expect(action).not.toHaveBeenCalled();
    await answer(solution());
    expect(action).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('host')).toBeOnTheScreen();
  });

  it('se laisse annuler', async () => {
    await render(<Host />);
    await fireEvent.press(screen.getByTestId('host'));
    await fireEvent.press(screen.getByTestId('kids-gate-cancel'));
    expect(screen.getByTestId('host')).toBeOnTheScreen();
    expect(action).not.toHaveBeenCalled();
  });
});
