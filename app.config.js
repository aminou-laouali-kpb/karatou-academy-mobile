/**
 * Complète app.json : la configuration Firebase, sans laquelle Android ne peut
 * recevoir aucune notification push (les rappels locaux marchent sans). Le fichier n'est
 * pas dans le repo : EAS le fournit par la variable GOOGLE_SERVICES_JSON (type « file »).
 *
 * Et un garde-fou : sur les serveurs d'EAS, une version compilée sans l'adresse de la base
 * s'installerait, puis ne se connecterait à rien. Mieux vaut que la compilation échoue.
 * Sans Sentry ni PostHog, l'app marche mais on ne verra ni ses pannes ni son usage : on le dit.
 */
const REQUIRED = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY'];
const RECOMMENDED = ['EXPO_PUBLIC_SENTRY_DSN', 'EXPO_PUBLIC_POSTHOG_KEY'];

module.exports = ({ config }) => {
  const missing = REQUIRED.filter((name) => !process.env[name]);
  if (process.env.EAS_BUILD === 'true' && missing.length > 0) {
    throw new Error(`Variables absentes de l'environnement EAS : ${missing.join(', ')}`);
  }
  const silent = RECOMMENDED.filter((name) => !process.env[name]);
  if (process.env.EAS_BUILD === 'true' && silent.length > 0) {
    console.warn(`Version sans suivi : ${silent.join(', ')} absente(s) de l'environnement EAS.`);
  }
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON;
  if (!googleServicesFile) return config;
  return { ...config, android: { ...config.android, googleServicesFile } };
};
