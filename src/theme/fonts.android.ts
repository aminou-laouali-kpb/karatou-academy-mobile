/**
 * Sur Android, les polices du §10.2 sont intégrées au build natif par le plugin
 * expo-font (app.json, assets/fonts/<nom>.ttf) : React Native les trouve par leur
 * nom de fichier, qui est aussi le nom de famille des tokens. Rien à charger au
 * démarrage, et les .ttf ne sont pas embarqués une seconde fois dans le bundle JS.
 */
export const appFonts: Record<string, number> = {};
