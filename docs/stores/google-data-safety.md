# Google Play — Data safety

Basé sur le code au commit `1c0d5e5`. Google compte aussi les données collectées par les SDK (Supabase, PostHog, Sentry ; le lecteur YouTube WebView est un contenu Google [SUPPOSITION : non déclaré comme SDK]).
« Partagée » = transférée à un tiers **hors** sous-traitant agissant pour vous. Supabase, PostHog et Sentry sont des sous-traitants → **non partagé**.

## Vue d'ensemble

| Question | Réponse |
|---|---|
| Votre appli collecte-t-elle ou partage-t-elle des données utilisateur requises ? | Oui |
| Toutes les données sont-elles chiffrées en transit ? | Oui (HTTPS partout) |
| Proposez-vous un moyen de demander la suppression des données ? | Oui : dans l'app + URL web [À FAIRE, bloquant] |
| Création de compte | Oui : nom d'utilisateur/mot de passe + OAuth (Google, Apple) |
| Engagement Families / examen de sécurité indépendant | Non |

## Types de données

| Catégorie | Type | Collectée | Partagée | Traitement éphémère | Obligatoire ? | Finalités |
|---|---|---|---|---|---|---|
| Infos personnelles | Nom | Oui | Non | Non | Obligatoire | Fonctionnalité, Gestion du compte |
| Infos personnelles | Adresse e-mail | Oui | Non | Non | Obligatoire | Fonctionnalité, Gestion du compte, Communications [SUPPOSITION : e-mails transactionnels] |
| Infos personnelles | ID utilisateur | Oui | Non | Non | Obligatoire | Fonctionnalité, Gestion du compte |
| Infos personnelles | Autres infos (pays, genre, langue) | Oui | Non | Non | Pays obligatoire, genre facultatif | Fonctionnalité, Analyse |
| Activité dans l'appli | Interactions avec l'appli | Oui | Non | Non | Obligatoire | Fonctionnalité, Analyse |
| Activité dans l'appli | Autre contenu généré par l'utilisateur | Oui (réponses aux exercices) | Non | Non | Obligatoire | Fonctionnalité |
| Infos sur l'appli et performances | Journaux de plantage | Oui | Non | Non | Obligatoire [SUPPOSITION : pas d'option de refus dans l'app] | Analyse |
| Infos sur l'appli et performances | Diagnostics | Oui | Non | Non | Obligatoire | Analyse |
| Appareil ou autres ID | ID de l'appareil | Oui (ID anonyme PostHog, ID d'installation Sentry) | Non | Non | Obligatoire | Analyse |

**Non collectés** : localisation, contacts, photos/vidéos, fichiers, audio, agenda, santé, finances, messages, navigation web, ID publicitaire.

### Points à trancher

- **[SUPPOSITION] Pas d'opt-out analytics** : si on ajoute un interrupteur « Statistiques d'usage » dans Paramètres, PostHog et Sentry peuvent passer en « Facultatif ». Recommandé à moyen terme (RGPD si apprenants UE).
- **[SUPPOSITION] Pays saisi ≠ « Localisation approximative »** chez Google (qui vise la position de l'appareil). Déclaré en « Autres infos ».
- **Classement visible des autres apprenants** (nom abrégé, avatar, pays) : ce n'est pas un « partage » au sens Google (pas de transfert à un tiers), mais le dire dans la politique de confidentialité.
- **Lien de vérification de certificat public** (nom + module) : idem, à mentionner dans la politique.
- Vérifier avant envoi : les réponses doivent correspondre mot pour mot à la politique de confidentialité, sinon rejet.

## Export CSV

Play Console permet d'importer un CSV Data safety. Pas généré ici : remplir à la main depuis ce tableau (≈ 10 min) est plus sûr la première fois.
