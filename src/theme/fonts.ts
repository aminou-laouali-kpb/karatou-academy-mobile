import { DMMono_400Regular } from '@expo-google-fonts/dm-mono';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { Literata_600SemiBold, Literata_700Bold } from '@expo-google-fonts/literata';

/**
 * Polices du §10.2, chargées au démarrage par useFonts() sur iOS et le web.
 * Android les intègre au build natif : voir fonts.android.ts.
 */
export const appFonts = {
  Literata_600SemiBold,
  Literata_700Bold,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  DMMono_400Regular,
};
