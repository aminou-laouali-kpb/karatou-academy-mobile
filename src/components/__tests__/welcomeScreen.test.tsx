import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import Welcome from '../../../app/(onboarding)/welcome';
import i18n from '@/i18n';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View };
});

beforeAll(() => i18n.changeLanguage('fr'));

describe('Écran de bienvenue', () => {
  it('défile : les boutons restent accessibles sur un petit écran ou en grande police', async () => {
    await render(<Welcome />);
    const start = screen.getByTestId('welcome-start');
    let node = start.parent;
    while (node && node.type !== 'RCTScrollView') node = node.parent;
    expect(node).not.toBeNull();
    await fireEvent.press(start);
    expect(router.push).toHaveBeenCalledWith('/question/language');
  });
});
