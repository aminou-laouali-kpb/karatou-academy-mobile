# App Store Connect — App Privacy (« étiquette nutritionnelle »)

Basé sur le code au commit `1c0d5e5`. Apple demande ce que collectent l'app **et ses SDK tiers** (Supabase, PostHog, Sentry, YouTube).
« Lié à l'utilisateur » = rattaché à son compte. « Suivi » = croisement avec des données d'autres sociétés à des fins publicitaires → **Non** partout.

**Collectez-vous des données ?** Oui.

## Types de données déclarés

| Catégorie Apple | Type | Source dans l'app | Lié à l'utilisateur | Suivi | Finalités |
|---|---|---|---|---|---|
| Coordonnées | Nom | Inscription (`full_name`), Apple/Google | Oui | Non | Fonctionnalités de l'app (ligue, certificats) |
| Coordonnées | Adresse e-mail | Compte Supabase | Oui | Non | Fonctionnalités de l'app (connexion, réinitialisation) |
| Contenu utilisateur | Autre contenu utilisateur | Réponses aux exercices (`step_results`) | Oui | Non | Fonctionnalités de l'app |
| Identifiants | ID utilisateur | UUID Supabase | Oui | Non | Fonctionnalités de l'app |
| Identifiants | ID de l'appareil | ID anonyme d'installation (PostHog, Sentry) [SUPPOSITION : déclaré par prudence, aligné sur Google] | Non | Non | Analyse |
| Utilisation | Interactions avec le produit | Tentatives de leçons, XP, séries ; événements PostHog | Oui (progression) | Non | Fonctionnalités de l'app, Analyse |
| Diagnostics | Données de plantage | Sentry | Non | Non | Fonctionnalités de l'app |
| Diagnostics | Données de performance | Sentry (traces 20 %) | Non | Non | Fonctionnalités de l'app |
| Autres données | Autres types de données | Pays, genre (facultatif), langue préférée | Oui | Non | Fonctionnalités de l'app, Analyse [SUPPOSITION : finalité « Analyse » si ces champs servent aux statistiques d'impact] |

### Points à trancher

- **[SUPPOSITION] Interactions produit = « Lié »** : la progression est sur le compte, donc on déclare « lié » même si PostHog est anonyme. Une seule ligne par type : on prend le cas le plus large.
- **[SUPPOSITION] Pays saisi à la main ≠ « Localisation approximative »** (Apple vise la localisation déduite de l'appareil). Déclaré en « Autres données ».
- **[SUPPOSITION] Genre** : Apple n'a pas de type dédié hors « Données sensibles » (qui couvre orientation sexuelle, origine, religion…). Le genre n'y figure pas ; on le met en « Autres données ».
- **Photos / avatar** : l'app ne propose pas d'upload. `avatar_url` vient de Google/Apple ou du web → non déclaré [SUPPOSITION].
- **Réponses de réflexion** : restent sur le téléphone, non déclarées (Apple ne compte que ce qui quitte l'appareil).
- **Notifications** : locales, aucun jeton envoyé → rien à déclarer.
- **YouTube** : le lecteur intégré est une page web Google. Apple considère généralement le contenu web tiers comme hors périmètre du SDK, mais Google peut collecter des données de lecture → le mentionner dans la politique de confidentialité [SUPPOSITION].
- **Adresse IP** : collectée techniquement par Supabase/Sentry/PostHog, non utilisée pour localiser. Apple n'exige pas de la déclarer si elle n'est pas utilisée comme localisation.

## Autres réglages App Store Connect liés

- URL de la politique de confidentialité : `https://verify.karatou.academy/privacy`.
- **Privacy manifest** (`PrivacyInfo.xcprivacy`) : Expo SDK 58 génère les « required reason APIs » des modules Expo ; vérifier que Sentry et PostHog livrent le leur et que le build EAS ne lève pas d'avertissement ITMS-91053 [À FAIRE à la première soumission].
- `ITSAppUsesNonExemptEncryption: false` déjà dans app.json → pas de question sur le chiffrement.
- Sign in with Apple présent (Google proposé) → conforme 4.8. Suppression de compte in-app → conforme 5.1.1(v).
