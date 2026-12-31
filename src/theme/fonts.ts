// Import graisse par graisse : l'index de chaque paquet embarque toutes ses graisses
// (près de 12 Mo de polices inutilisées dans l'app).
import { DMMono_400Regular } from '@expo-google-fonts/dm-mono/400Regular';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Literata_600SemiBold } from '@expo-google-fonts/literata/600SemiBold';
import { Literata_700Bold } from '@expo-google-fonts/literata/700Bold';

/** Polices du §10.2, chargées au démarrage par useFonts(). */
export const appFonts = {
  Literata_600SemiBold,
  Literata_700Bold,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  DMMono_400Regular,
};
