import { render, screen } from '@testing-library/react-native';

import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import i18n from '@/i18n';

beforeEach(() => i18n.changeLanguage('dje'));
afterAll(() => i18n.changeLanguage('fr'));

const notes = () =>
  [i18n.t('language.betaNotice'), i18n.t('language.poweredBy')].map(
    (text) => screen.getByText(text).props.className as string,
  );

describe('LanguageSwitcher', () => {
  it('éclaircit ses notes sur un fond sombre (contraste AA)', async () => {
    await render(<LanguageSwitcher tone="onDark" />);
    notes().forEach((className) => {
      expect(className).toContain('text-blue-100');
      expect(className).not.toContain('text-gray-');
    });
  });

  it('garde sa couleur habituelle sur un fond clair', async () => {
    await render(<LanguageSwitcher />);
    notes().forEach((className) => expect(className).toContain('text-gray-'));
  });
});
