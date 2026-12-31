# Ce qui reste avant la publication

État au 31 décembre 2026. À faire dans cet ordre : chaque partie débloque la suivante.

## 1. Décider

- [ ] **Mode Kids** dans la première version, ou non (voir [README](README.md)).
- [ ] **Entité qui publie** : son nom légal va dans la politique de confidentialité et sur les deux stores.
- [ ] **Compte Google Play** : personnel ou organisation, et depuis quand ? Un compte personnel créé après le
  13 novembre 2023 impose un
  [test fermé](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) avant la
  publication : 12 testeurs inscrits 14 jours de suite. En inviter 15 à 20, car celui qui sort recommence à zéro.
- [ ] **Pays à l'inscription** : obligatoire aujourd'hui. Apple (règle 5.1.1) peut demander de le rendre facultatif.

## 2. Mettre en ligne ce qui est prêt

- [ ] **Mettre le travail à l'abri** : les branches du site `feature/parcours-v2` et `claude/correctifs-base`,
  dont les migrations de la base en production, n'existent que sur un Mac. Le dépôt du site est public et
  elles contiennent des cours pas encore publiés : le passer en privé **avant** de les envoyer.
- [ ] Fusionner les corrections de l'app.
- [ ] Site : appliquer la migration `20270101090000` **seule**, publier la page Certificats en même temps,
  puis les pages Confidentialité, Conditions, Suppression de compte et Assistance. L'ordre exact est dans
  `docs/go-live-runbook.md` du dépôt web. **Ne jamais lancer `supabase db push`** : il rejouerait des
  migrations déjà appliquées et publierait les cours du 5 janvier.
- [ ] Ouvrir les quatre pages sur un téléphone : les stores refusent un lien mort.

## 3. Régler les consoles

- [ ] **Supabase, adresses de retour** : ajouter `karatou://auth/callback` et `karatou://reset-password`,
  retirer celles qui commencent par `exp://`. Sans elles, les liens « confirmer mon compte » et « mot de
  passe oublié » ne ramènent pas dans l'app.
- [ ] **Supabase, e-mails** : brancher Resend. L'envoi par défaut est limité à quelques messages par heure.
  Tester avec une adresse extérieure à l'équipe, puis ajouter Resend à la politique de confidentialité.
- [ ] **Supabase, mots de passe** : activer « Leaked password protection ».
- [ ] **Notifications** : créer le projet Firebase, donner `google-services.json` à EAS
  (`GOOGLE_SERVICES_JSON`), la clé FCM et la clé APNs à Expo. Envoyer un vrai message sur un Android et un
  iPhone : aucun téléphone n'est encore inscrit en base.
- [ ] **Sentry et PostHog** : créer les projets, mettre `EXPO_PUBLIC_SENTRY_DSN` et `EXPO_PUBLIC_POSTHOG_KEY`
  dans `.env.local` (iPhone) et dans EAS (Android). Sans ces clés, aucun plantage ne remonte. Ensuite
  seulement, retirer `SENTRY_DISABLE_AUTO_UPLOAD` d'`eas.json`.
- [ ] **Compte de démonstration** : une vraie adresse confirmée, quelques leçons finies, un certificat. Son
  mot de passe va dans les consoles, jamais dans ce dépôt.

## 4. Finir le contenu visible dès l'ouverture

- [ ] Haoussa : 41 leçons (6 cours) écrites sans les lettres ɓ ɗ ƙ ƴ, à reprendre puis à faire relire.
- [ ] « Noma da waya » : deux leçons n'existent qu'en français.
- [ ] Carte « Pilote zarma » : aucun audio en ligne. L'enregistrer ou masquer la carte.
- [ ] Parcours : un seul est complet sur neuf. Publier les cours prévus, ou masquer « Digital marketer » (1 cours sur 6)
  et « Data analyst » (1 sur 5) en attendant.

## 5. iPhone

La compilation se fait avec Xcode sur le Mac, pas avec EAS.

- [ ] `npx expo install --fix`, puis relancer les tests : 17 paquets ont une version corrective plus récente.
- [ ] `npx expo prebuild -p ios`, puis numéro de build **4** (le 3 est déjà sur TestFlight).
- [ ] Le dossier du projet contient des espaces, et le script de Sentry les coupe. Dans la phase « Bundle
  React Native code and images », retirer le deuxième argument passé à `sentry-xcode.sh`. Sinon la
  compilation échoue (« No such file or directory », encore vérifié le 31 décembre).
- [ ] Archiver, envoyer sur TestFlight, installer sur un vrai iPhone.
- [ ] Remplir [App Privacy](apple-app-privacy.md), l'âge et la [fiche](fiche-app-store.md).

## 6. Android

- [ ] `eas build --platform android --profile production`. Le premier fichier s'envoie à la main dans la console.
- [ ] Remplir la [sécurité des données](google-data-safety.md) et la [fiche](fiche-google-play.md).
- [ ] Copier l'empreinte SHA-256 de la clé de signature Google dans `.well-known/assetlinks.json` du site,
  pour que les liens de cours ouvrent l'app.
- [ ] Demander aux testeurs de supprimer l'ancienne app du 5 décembre : signée autrement, elle bloque
  l'installation depuis le Play Store.
- [ ] Test fermé, si le compte l'exige.

## 7. Essayer sur de vrais téléphones

Aucun de ces essais n'a encore été fait sur un appareil réel avec cette version. Prendre un Android d'entrée
de gamme et un iPhone, avec un compte de test.

- [ ] Inscription, e-mail de confirmation, retour dans l'app.
- [ ] Mot de passe oublié.
- [ ] Leçon téléchargée faite en mode avion, puis synchronisation.
- [ ] Certificat, partage sur WhatsApp, page de vérification.
- [ ] Rappel quotidien et annonce d'un nouveau cours.
- [ ] Changement de langue, clavier haoussa, grande taille de police.
- [ ] Suppression du compte de test, dans l'app puis depuis la page web.

## 8. Envoyer

- [ ] App Store : version soumise avec les notes pour le relecteur.
- [ ] Google Play : si le test fermé était exigé, demander l'accès à la production (réponse en 7 jours en
  général), puis publier.
- [ ] Chaque envoi, sur TestFlight comme sur les stores, attend l'accord d'Aminou.
