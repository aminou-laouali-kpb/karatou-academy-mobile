# Google Play : sécurité des données

Supabase, PostHog, Sentry et Expo travaillent pour nous : pour Google, ce n'est
[pas un « partage »](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en).
Le code de bourse non plus : l'apprenant le saisit lui-même, et l'écran dit ce que l'organisation verra.

| Question | Réponse |
|---|---|
| L'appli collecte-t-elle des données ? | Oui |
| Sont-elles chiffrées en transit ? | Oui |
| Peut-on demander leur suppression ? | Oui, dans l'app et sur `https://verify.karatou.academy/delete-account` |
| Création de compte | Nom d'utilisateur et mot de passe |
| Engagement « Familles » | Selon le choix sur le mode Kids (voir [README](README.md)) |

| Catégorie | Type | Collectée | Partagée | Obligatoire | Finalités |
|---|---|---|---|---|---|
| Position | Position approximative (déduite de l'adresse IP) | Oui | Non | Oui | Analyse |
| Infos personnelles | Nom | Oui | Non | Oui | Fonctionnalité, Gestion du compte |
| Infos personnelles | Adresse e-mail | Oui | Non | Oui | Fonctionnalité, Gestion du compte |
| Infos personnelles | ID utilisateur | Oui | Non | Oui | Fonctionnalité, Gestion du compte |
| Infos personnelles | Autres infos (pays, genre facultatif, langue) | Oui | Non | Oui | Fonctionnalité, Analyse |
| Activité dans l'appli | Interactions avec l'appli | Oui | Non | Oui | Fonctionnalité, Analyse |
| Activité dans l'appli | Autre contenu (réponses aux exercices) | Oui | Non | Oui | Fonctionnalité |
| Infos et performances | Journaux de plantage | Oui | Non | Oui | Analyse |
| Infos et performances | Diagnostics | Oui | Non | Oui | Analyse |
| Appareil ou autres ID | Jeton de notification, identifiants PostHog et Sentry | Oui | Non | Oui | Fonctionnalité, Communications du développeur, Analyse |

**Traitement éphémère** : Non partout.

**Non collectés** : position précise, contacts, photos, vidéos, fichiers, audio, agenda, santé,
finances, messages, historique web, identifiant publicitaire.

Avant d'envoyer : relire la [politique de confidentialité](https://verify.karatou.academy/privacy). Les
réponses doivent dire la même chose qu'elle.
