import { Linking, Share } from 'react-native';

import { courseUrl, inviteUrl, shareMessage, whatsappUrl } from '../share';

describe('partage', () => {
  afterEach(() => jest.restoreAllMocks());

  it('construit les liens du cours, de l’inscription et de WhatsApp', () => {
    expect(courseUrl('kudi-waya')).toBe('https://course.karatou.academy/learn/kudi-waya');
    expect(inviteUrl()).toBe('https://course.karatou.academy/register');
    expect(whatsappUrl('Salut & bienvenue')).toBe('whatsapp://send?text=Salut%20%26%20bienvenue');
  });

  it('ouvre WhatsApp avec le message prêt', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await expect(shareMessage('Bonjour')).resolves.toBe('whatsapp');
    expect(open).toHaveBeenCalledWith('whatsapp://send?text=Bonjour');
  });

  it('sans WhatsApp, passe par le menu de partage du téléphone', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no handler'));
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    await expect(shareMessage('Bonjour')).resolves.toBe('system');
    expect(share).toHaveBeenCalledWith({ message: 'Bonjour' });
    share.mockResolvedValue({ action: Share.dismissedAction, activityType: undefined });
    await expect(shareMessage('Bonjour')).resolves.toBe('cancelled');
  });
});
