# Checklists bêta interne — TestFlight et test interne Play

Objectif fiche §11 (S9) : 20 à 50 apprenants pendant 2 semaines, sessions sans plantage ≥ 99,5 % (Sentry).

## 0. Avant tout build (commun)

- [ ] Variables EAS du profil `production` (et `preview`) : `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_SENTRY_DSN`, `EXPO_PUBLIC_POSTHOG_KEY`, `EXPO_PUBLIC_VERIFY_BASE_URL` → `eas env:list --environment production`
- [ ] Secret Sentry pour l'envoi des sourcemaps : `SENTRY_AUTH_TOKEN` (EAS, visibilité « secret »), org/projet dans le plugin `@sentry/react-native` [SUPPOSITION : pas encore configuré dans app.json]
- [ ] `version` = `1.0.0` dans app.json ; numéros de build gérés par EAS (`appVersionSource: remote`, `autoIncrement`)
- [ ] Polices intégrées au build et minification Android (reportés en PR #14) : décider si on les fait avant la bêta [SUPPOSITION : oui pour la minification, impact taille APK]
- [ ] `npm run lint && npm run typecheck && npm test` verts sur `main`, E2E Maestro Android vert
- [ ] Liens de domaine : `apple-app-site-association` et `assetlinks.json` servis sur `course.karatou.academy` avec l'ID d'équipe Apple et l'empreinte SHA-256 de la clé de signature **Play** (pas celle d'upload)
- [ ] Supabase Auth : URL de redirection `karatou://auth/callback` autorisée ; Apple et Google activés en prod
- [ ] Compte de démo pour la revue, avec progression non vide
- [ ] Politique de confidentialité et CGU en ligne (README, bloquant n° 1)

## 1. TestFlight (iOS)

### Configuration (une fois)
- [ ] Apple Developer Program actif (99 $/an), rôle Admin pour celui qui lance EAS
- [ ] App Store Connect > Apps > « + » : nom `Karatou Academy`, bundle `academy.karatou.app`, langue principale FR, SKU
- [ ] Capability « Sign In with Apple » et « Associated Domains » sur l'App ID (EAS le fait si on le laisse gérer les credentials)
- [ ] Clé API App Store Connect pour `eas submit` (rôle App Manager) : `eas credentials` ou `submit.production.ios.ascAppId` dans eas.json
- [ ] App Privacy rempli ([apple-app-privacy.md](apple-app-privacy.md)) — exigé avant le test **externe**, conseillé dès maintenant
- [ ] Classification d'âge remplie

### Build et envoi
- [ ] `eas build --platform ios --profile production`
- [ ] `eas submit --platform ios --latest` (ou `--auto-submit` sur le build)
- [ ] Attendre le traitement (10–30 min) ; répondre « Non » à la question export si elle apparaît (déjà couvert par `ITSAppUsesNonExemptEncryption`)

### Testeurs
- [ ] **Interne** (≤ 100 personnes ayant un rôle dans App Store Connect, pas de revue Apple) : équipe Karatou
- [ ] **Externe** (≤ 10 000, première build soumise à la Beta App Review, ~24–48 h) : les 20–50 apprenants. Créer un groupe « Bêta apprenants », activer le **lien public** TestFlight (plus simple que des e-mails)
- [ ] Renseigner « Informations de test » : description, e-mail de feedback, compte de démo, « Quoi tester »
- [ ] Les testeurs installent l'app TestFlight puis ouvrent le lien
- [ ] Une build expire après 90 jours

**Limite terrain** : peu d'apprenants d'Afrique de l'Ouest ont un iPhone. Prévoir la majorité des testeurs sur Android.

## 2. Test interne Google Play (Android)

### Configuration (une fois)
- [ ] Compte Play Console (25 $), identité vérifiée ; **noter si le compte est personnel ou organisation** (règle des 12 testeurs, README bloquant n° 3)
- [ ] Créer l'app : nom, langue par défaut FR, Application, Gratuite, déclarations acceptées
- [ ] Play App Signing activé (par défaut) ; récupérer l'empreinte SHA-256 de la clé de signature pour `assetlinks.json` et pour Google Sign-In (client OAuth Android dans Google Cloud) [SUPPOSITION : la connexion Google passe par le navigateur via Supabase OAuth, donc l'empreinte n'est pas nécessaire pour l'auth, seulement pour les App Links]
- [ ] Compte de service Google Cloud avec accès Play Console (rôle « Release manager ») → clé JSON dans EAS pour `eas submit`
- [ ] **Premier AAB à envoyer à la main** dans la console (Google n'autorise l'API qu'après un premier upload)

### Fiche minimale pour le test interne
Le test interne n'exige pas la fiche complète, mais la console bloque la publication tant que « Contenu de l'app » n'est pas rempli :
- [ ] Accès à l'app (compte de démo), Annonces (Non), Classification du contenu, Public cible (13+), Data safety ([google-data-safety.md](google-data-safety.md)), URL de confidentialité, Appli d'actualités (Non), ID publicitaire (Non)

### Build et envoi
- [ ] `eas build --platform android --profile production` (AAB)
- [ ] Premier envoi : télécharger l'AAB depuis EAS, Play Console > Tests > Test interne > Créer une version > importer
- [ ] Ensuite : `eas submit --platform android --latest` avec `track: internal` dans `submit.production.android` d'eas.json
- [ ] Notes de version FR/EN

### Testeurs
- [ ] Test interne : jusqu'à 100 testeurs par liste d'e-mails (comptes Google), disponible en quelques minutes, sans revue complète
- [ ] Partager le lien d'inscription ; chaque testeur l'accepte puis installe depuis Play
- [ ] **Si compte personnel** : ouvrir aussi un **test fermé** avec ≥ 12 testeurs inscrits pendant 14 jours consécutifs, puis demander l'accès production (questionnaire). Lancer le test fermé en parallèle dès le début de la bêta pour ne pas perdre 2 semaines
- [ ] Alternative légère pour des testeurs sans compte Google à jour : APK du profil `preview` partagé via EAS (lien d'installation) [SUPPOSITION]

## 3. Pendant la bêta (2 semaines)

- [ ] Recruter 20–50 apprenants, mix Android d'entrée de gamme, 3 langues, au moins quelques-uns en data mobile limitée
- [ ] Groupe WhatsApp de bêta + formulaire de retour court (FR/EN/HA)
- [ ] Scénarios à tester : onboarding → 1ʳᵉ leçon en < 12 min ; leçon en mode avion puis synchro ; certificat + partage WhatsApp ; changement de langue ; suppression de compte (sur un compte de test)
- [ ] Suivi quotidien : Sentry (crash-free sessions ≥ 99,5 %), Play Console Android vitals (ANR), PostHog (rétention J1/J7, abandon par étape)
- [ ] Corrections JS via `eas update --channel production` ; correctifs natifs = nouveau build
- [ ] Bilan fin de bêta → décision soumission production
