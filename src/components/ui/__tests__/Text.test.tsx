import { render, screen } from '@testing-library/react-native';

import i18n from '@/i18n';

import { ContentLanguage, Text } from '../Text';

const classOf = (testID: string) => String(screen.getByTestId(testID).props.className ?? '').split(' ');

beforeEach(() => i18n.changeLanguage('fr'));
afterAll(() => i18n.changeLanguage('fr'));

describe('Text', () => {
  it('titre d’un contenu haoussa ou zarma dans une app en français : police qui a ƙ ɗ ɓ ƴ', async () => {
    await render(
      <>
        <Text testID="fr" variant="h2">
          Titre
        </Text>
        <ContentLanguage value="ha">
          <Text testID="ha" variant="h2">
            Ƙa&apos;idar ɗalibai
          </Text>
          <Text testID="body">ɗalibai</Text>
        </ContentLanguage>
        <ContentLanguage value="dje">
          <Text testID="dje" variant="h1">
            Zamba ceyaŋ
          </Text>
        </ContentLanguage>
      </>,
    );
    expect(classOf('fr')).toContain('font-heading');
    for (const id of ['ha', 'dje']) {
      expect(classOf(id)).toContain('font-body-bold');
      expect(classOf(id)).not.toContain('font-heading');
    }
    expect(classOf('body')).toContain('font-body');
  });

  it('interface en haoussa : les titres restent sans Literata, même autour d’un contenu français', async () => {
    await i18n.changeLanguage('ha');
    await render(
      <ContentLanguage value="fr">
        <Text testID="title" variant="h2">
          Abubuwan tunawa
        </Text>
      </ContentLanguage>,
    );
    expect(classOf('title')).toContain('font-body-bold');
  });

  it('meta et eyebrow : gris AA par défaut, remplacé par la couleur demandée', async () => {
    await render(
      <>
        <Text testID="meta" variant="meta">
          a
        </Text>
        <Text testID="eyebrow" variant="eyebrow">
          b
        </Text>
        <Text testID="on-dark" variant="meta" className="text-white">
          c
        </Text>
      </>,
    );
    expect(classOf('meta')).toContain('text-gray-600');
    expect(classOf('eyebrow')).toContain('text-gray-600');
    expect(classOf('on-dark')).toContain('text-white');
    expect(classOf('on-dark')).not.toContain('text-gray-600');
  });
});
