import { fireEvent, render, screen } from '@testing-library/react-native';

import i18n from '@/i18n';

import { Avatar, initialsOf } from '../Avatar';
import { Button } from '../Button';
import { Chip } from '../Chip';
import { ProgressBar, SegmentedProgressBar } from '../ProgressBar';
import { Text } from '../Text';

describe('Button', () => {
  it('appelle onPress et expose un rôle accessible', async () => {
    const onPress = jest.fn();
    await render(<Button label="Continuer" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Continuer' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('ne réagit pas quand il est désactivé ou en chargement', async () => {
    const onPress = jest.fn();
    const { rerender } = await render(<Button label="Vérifier" disabled onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button'));
    await rerender(<Button label="Vérifier" loading onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button'));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('Button : libellés longs', () => {
  it.each(['primary', 'secondary', 'gold', 'ghost'] as const)('%s passe sur 2 lignes', async (variant) => {
    const label = 'Ina da lambar abokin hulɗa ko tallafin karatu';
    await render(<Button label={label} variant={variant} />);
    const text = screen.getByText(label);
    expect(text.props.numberOfLines).toBe(2);
    // Hauteur souple : pas de « h-[52px] » qui couperait la 2e ligne.
    expect(text.parent?.props.className.split(' ')).toEqual(expect.arrayContaining(['min-h-[52px]']));
    expect(text.parent?.props.className.split(' ')).not.toContain('h-[52px]');
  });
});

describe('Chip', () => {
  it('annonce son état sélectionné', async () => {
    await render(<Chip label="IA" selected />);
    expect(screen.getByRole('button', { name: 'IA' })).toBeSelected();
  });
});

describe('ProgressBar', () => {
  it('borne la valeur entre 0 et 100 %', async () => {
    await render(<ProgressBar value={1.7} accessibilityLabel="p" />);
    expect(screen.getByLabelText('p').props.accessibilityValue.now).toBe(100);
  });

  it('affiche un segment par étape', async () => {
    await render(<SegmentedProgressBar total={5} completed={2} />);
    expect(screen.getAllByTestId('segment-done')).toHaveLength(2);
    expect(screen.getAllByTestId('segment-todo')).toHaveLength(3);
  });
});

describe('Avatar', () => {
  it.each([
    ['Aïcha Moussa', 'AM'],
    ['Fatouma', 'F'],
    ['  ibrahim  sani  dan ', 'ID'],
    ['', '?'],
  ])('initiales de « %s » = %s', (name, expected) => {
    expect(initialsOf(name)).toBe(expected);
  });

  it('affiche les initiales sans image', async () => {
    await render(<Avatar name="Aïcha Moussa" />);
    expect(screen.getByText('AM')).toBeTruthy();
  });
});

describe('Text en hausa', () => {
  afterEach(() => i18n.changeLanguage('fr'));

  it('remplace Literata par Inter gras pour les titres', async () => {
    await i18n.changeLanguage('ha');
    await render(<Text variant="h1">Ƙirƙiri asusunka</Text>);
    // NativeWind ne calcule pas les styles sous Jest : on vérifie les classes.
    const className: string = screen.getByText('Ƙirƙiri asusunka').props.className;
    expect(className).toContain('font-body-bold');
    expect(className).not.toContain('font-heading');
  });

  it('garde Literata en français', async () => {
    await render(<Text variant="h1">Crée ton compte</Text>);
    expect(screen.getByText('Crée ton compte').props.className).toContain('font-heading');
  });
});
