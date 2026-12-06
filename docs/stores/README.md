# Bêta interne stores — brouillons

Brouillons pour le S9 de la fiche (§11) : bêta TestFlight + test interne Play, fiches stores FR/EN,
App Privacy (Apple) et Data safety (Google). Rien n'a été saisi dans les consoles.

Convention : **[SUPPOSITION]** = déduit du code ou choisi par défaut, à confirmer par Aminou.
**[À FAIRE]** = action humaine dans une console ou sur le web.

| Fichier | Contenu |
|---|---|
| [fiche-app-store.md](fiche-app-store.md) | Textes App Store Connect FR + EN, catégorie, âge, captures |
| [fiche-google-play.md](fiche-google-play.md) | Textes Play Console FR + EN, catégorie, classification, captures |
| [apple-app-privacy.md](apple-app-privacy.md) | Réponses au questionnaire « App Privacy » |
| [google-data-safety.md](google-data-safety.md) | Réponses au formulaire « Data safety » |
| [checklist-beta.md](checklist-beta.md) | Checklists TestFlight et test interne Play, pas à pas |

## Ce que le code montre (base des formulaires)

- Comptes Supabase : e-mail + mot de passe, Google (OAuth), Apple (Sign in with Apple).
- Inscription : nom complet, e-mail, pays, genre (facultatif). `profiles` lu : `full_name, country, gender, preferred_language, avatar_url`.
- Progression : tentatives de leçons (`karatou_lesson_attempts` : scores, durée, vidéo vue, plateforme), XP, séries, badges, ligue, certificats.
- Ligue : « Prénom N. » + avatar + pays visibles des autres apprenants (masquable).
- Certificat : lien de vérification public (nom + module).
- Réponses de réflexion : **restent sur le téléphone** (v1).
- PostHog (cloud UE) : événements produit, **sans `identify()`** → ID anonyme, autocapture écrans/touches désactivée.
- Sentry : plantages + performance (20 %), `sendDefaultPii: false`, pas de `setUser`.
- Notifications : **locales uniquement** (pas de jeton push envoyé).
- Vidéos : lecteur YouTube intégré (WebView) → Google reçoit des données de lecture.
- Pas de pub, pas d'achat intégré, pas de localisation GPS, pas de caméra/photos, pas de contacts.
- Suppression de compte in-app : `app/settings/delete-account.tsx` → Edge Function `delete-account`.

## Bloquants avant de pouvoir soumettre

1. **[À FAIRE] Politique de confidentialité en ligne.** L'app pointe vers `https://verify.karatou.academy/privacy` et `/terms` : vérifier que ces pages existent et citent PostHog, Sentry, YouTube, Supabase. Les deux stores exigent l'URL.
2. **[À FAIRE] Page web de suppression de compte** (exigée par Google Play, champ « Delete account URL ») — sans installer l'app. Proposition : `https://course.karatou.academy/delete-account` [SUPPOSITION], ou une page qui explique la procédure + adresse e-mail.
3. **[À FAIRE] Type de compte Google Play.** Compte **personnel** créé après nov. 2023 : test **fermé** avec ≥ 12 testeurs inscrits pendant 14 jours consécutifs avant la production. Compte **organisation** : non concerné. Le test interne ne compte pas pour cette règle.
4. **[À FAIRE] Compte de démo pour la revue** (Apple et Google, accès aux écrans connectés) : créer `review@…` avec une progression non vide.
5. **[À FAIRE] Captures d'écran propres** : les `docs/screenshots/` actuelles sont des captures de sprint (données de test). Refaire en FR et EN aux tailles demandées.
6. **Cible Android** : Google exige API 36 (Android 16) pour les nouvelles apps depuis le 31/08/2026. Expo SDK 58 cible déjà une API récente : vérifier `targetSdkVersion` dans le build EAS [SUPPOSITION].

## Hausa

L'App Store ne propose pas le haoussa pour les fiches ; pour Play, à vérifier dans la liste des langues [SUPPOSITION : absent]. Fiches en FR et EN uniquement, la description mentionne que l'app est disponible en haoussa.
