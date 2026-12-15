import { Linking, Share } from 'react-native';

import { env } from '@/lib/env';

/** Adresse web d'un cours (même page que sur la web app, qui sait ouvrir l'app). */
export function courseUrl(slug: string): string {
  return `${env.webAppUrl}/learn/${encodeURIComponent(slug)}`;
}

/** Adresse d'inscription, pour inviter un proche. */
export function inviteUrl(): string {
  return `${env.webAppUrl}/register`;
}

/** Lien WhatsApp qui ouvre la conversation avec le message prêt à envoyer. */
export function whatsappUrl(message: string): string {
  return `whatsapp://send?text=${encodeURIComponent(message)}`;
}

export type ShareChannel = 'whatsapp' | 'system' | 'cancelled';

/**
 * Partage d'abord sur WhatsApp (la messagerie de nos apprenants) ; si WhatsApp n'est
 * pas installé, ouvre le menu de partage du téléphone. Rien ne part sans l'apprenant :
 * il choisit le contact et appuie lui-même sur « Envoyer ».
 */
export async function shareMessage(message: string): Promise<ShareChannel> {
  try {
    await Linking.openURL(whatsappUrl(message));
    return 'whatsapp';
  } catch {
    const result = await Share.share({ message });
    return result.action === Share.sharedAction ? 'system' : 'cancelled';
  }
}
