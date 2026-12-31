# App Store Connect : App Privacy

Apple demande ce que collectent l'app et ses bibliothèques (Supabase, PostHog, Sentry).
« Lié » : rattaché au compte. « Suivi » : croisement avec d'autres sociétés pour la publicité, donc **Non** partout.

**Collectez-vous des données ?** Oui.

| Catégorie | Type | D'où il vient | Lié | Finalités |
|---|---|---|---|---|
| Coordonnées | Nom | Inscription | Oui | Fonctionnalités de l'app |
| Coordonnées | Adresse e-mail | Compte | Oui | Fonctionnalités de l'app |
| Localisation | Position approximative | PostHog la déduit de l'adresse IP | Non | Analyse |
| Contenu utilisateur | Autre contenu | Réponses aux exercices | Oui | Fonctionnalités de l'app |
| Identifiants | ID utilisateur | Compte Supabase | Oui | Fonctionnalités de l'app |
| Identifiants | ID de l'appareil | Jeton de notification ; identifiants d'installation PostHog et Sentry | Oui | Fonctionnalités de l'app, Marketing du développeur (annonces de cours), Analyse |
| Utilisation | Interactions avec le produit | Leçons, XP, séries ; événements PostHog | Oui | Fonctionnalités de l'app, Analyse |
| Diagnostics | Données de plantage | Sentry | Non | Fonctionnalités de l'app |
| Diagnostics | Données de performance | Sentry | Non | Fonctionnalités de l'app |
| Autres données | Autres types | Pays, genre facultatif, langue, but, niveau, fuseau horaire, parrainage, organisation de la bourse | Oui | Fonctionnalités de l'app, Analyse |

## Pourquoi ces réponses

- **Une seule ligne par type** : on prend le cas le plus large. Les événements PostHog ne sont pas liés
  au compte, mais la progression l'est ; « Interactions » est donc « Lié ».
- **Position approximative** : pour retirer cette ligne ici et chez Google, mettre `disableGeoip: true`
  dans `src/lib/analytics.ts`, puis retirer la phrase de la politique de confidentialité.
- **Réponses de réflexion** : elles ne quittent pas le téléphone, rien à déclarer.
- **Photo** : l'app ne permet pas d'en envoyer.

## Réglages liés

- Politique de confidentialité : `https://verify.karatou.academy/privacy`.
- Chiffrement : `ITSAppUsesNonExemptEncryption: false` est déjà dans `app.json`, aucune question.
- Suppression du compte : présente dans l'app (règle 5.1.1(v)).
- À la première soumission, vérifier qu'Apple n'envoie pas d'avertissement ITMS-91053 (manifestes de
  confidentialité des bibliothèques).
