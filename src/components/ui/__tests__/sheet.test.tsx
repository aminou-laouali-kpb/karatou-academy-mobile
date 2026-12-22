import { render, screen } from '@testing-library/react-native';

import i18n from '@/i18n';

import { Sheet } from '../Sheet';
import { Text } from '../Text';

// Le mock de la bibliothèque n'affiche que le contenu : ici, le fond et la poignée aussi.
jest.mock('@gorhom/bottom-sheet', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    BottomSheetModal: ({
      children,
      backdropComponent: Backdrop,
      handleComponent: Handle,
    }: Record<string, any>) => (
      <>
        <Backdrop />
        <Handle />
        {children}
      </>
    ),
    BottomSheetView: View,
    BottomSheetBackdrop: (props: object) => <View testID="backdrop" {...props} />,
    BottomSheetHandle: (props: object) => <View testID="handle" {...props} />,
  };
});
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const hidden = { includeHiddenElements: true };
afterEach(() => i18n.changeLanguage('fr'));

describe('Sheet et lecteur d’écran', () => {
  it('le fond annonce « Fermer » dans la langue de l’app ; la poignée se tait', async () => {
    await i18n.changeLanguage('ha');
    await render(
      <Sheet>
        <Text>Contenu</Text>
      </Sheet>,
    );
    const backdrop = screen.getByTestId('backdrop', hidden);
    expect(backdrop.props).toMatchObject({ accessible: true, accessibilityLabel: 'Rufe' });
    expect(backdrop.props.accessibilityHint).toBe(i18n.t('common.closeSheet'));
    expect(screen.getByTestId('handle', hidden).props).toMatchObject({
      accessible: false,
      accessibilityLabel: null,
      accessibilityHint: null,
    });
  });

  it('feuille qu’on ne ferme pas par le fond : le fond n’est pas annoncé', async () => {
    await render(
      <Sheet dismissible={false}>
        <Text>Contenu</Text>
      </Sheet>,
    );
    expect(screen.getByTestId('backdrop', hidden).props.accessible).toBe(false);
  });
});
