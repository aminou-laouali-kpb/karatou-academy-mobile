# Partie A : app mobile (dépôt `karatou-academy-mobile`)

**Objectif :** avoir samedi un build Android stable, installé sur le téléphone de démo. Il affiche le zarma en bêta, la mention Namu AI et des parcours marqués Gratuit / Premium.
**Où :** Claude Code, dans ce dépôt (`~/Documents/Karatou Academy Mobile App`). Les règles du `CLAUDE.md` s'appliquent : aucune migration ici, chaque texte existe en FR, EN et HA, aucune clé sensible dans l'app.

## Avant samedi

### A1 : partir de la bonne version (mardi)
- Le checkout principal est sur `sprint/s14-wahou`, qui a 10 commits d'avance sur `main` (sprints 10 à 14).
- Décider du sort de la modification non commitée de `scripts/lesson-audio/generate.ts` : la committer ou l'écarter.
- Ouvrir la PR `sprint/s14-wahou` → `main` et la fusionner.
- Lancer `eas build -p android --profile preview` et l'installer sur le téléphone de démo. Vérifier `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_ANON_KEY` dans le profil, et que les mises à jour à distance sont sur le canal `preview`.
- Dans ce build, vérifier que `karatou://dev/ui` ne mène nulle part et que les modules en brouillon (productivite-google, agriculture-ia) n'apparaissent pas.

### A2 : zarma en bêta (3 à 5 h)
- Ajouter `'dje'` dans `src/i18n/index.ts` et créer `src/i18n/locales/dje.json` partiel. Ce qui manque retombe sur le français grâce à `fallbackLng`.
- Ajouter un badge « Bêta » dans `LanguageSwitcher` et dans l'étape langue de `app/(onboarding)/question/[step].tsx`.
- Ajouter les clés `language.dje` dans `fr.json`, `en.json` et `ha.json`.
- Déclarer `dje` comme exception explicite dans les deux tests de parité (`src/i18n/__tests__/parity.test.ts` et `src/i18n/locales/parity.test.ts`).
- Garder le choix zarma en local uniquement. Ne jamais écrire `'dje'` dans `profiles.preferred_language` : la contrainte en base n'accepte que fr, en et ha. Côté serveur, le profil reste en `fr`.
- Ne pas élargir le type `Lang` du lesson-engine : le contenu des cours reste en français.
- Vérifier que la police Inter affiche ɲ, ŋ, ɛ, ɔ et les voyelles nasales. Exclure Literata, comme pour le haoussa.
- Chaînes zarma : elles viennent de la partie C (C4). Si elles ne sont pas arrivées jeudi soir, passer au repli : « Zarma, bientôt », non sélectionnable (1 h).

### A3 : mention Namu AI
- Ajouter une clé `language.poweredBy` : « Haoussa et Zarma en partenariat avec Namu AI ». Elle doit exister en FR, EN et HA dans le même commit.
- Afficher la mention en petit sous la liste des langues à l'onboarding, et sur une ligne de `app/settings/index.tsx` (section « Informations légales » ou « À propos »).

### A4 : Gratuit / Premium dans les parcours (affichage seulement)
- Dans `app/track/[slug].tsx` : badge « Gratuit » sur le 1er cours, badge « Premium » sur les suivants. Toucher un cours Premium ouvre une feuille « Bientôt disponible, ou avec un code partenaire », avec un lien vers l'écran de bourse.
- Lire les colonnes optionnelles de `karatou_tracks` (`is_paid`, `free_preview_course_id`, `price_amount`, `price_currency`). Si elles sont absentes ou à `false`, l'écran ne change pas. **Aucun verrouillage réel.**
- Régénérer `src/lib/database.types.ts` (`npm run db:types`) une fois la migration B1 appliquée. D'ici là, utiliser un type local optionnel.

### A5 : nettoyage visible
- Ne plus afficher les champs `enrolled` et `rating` des modules : leurs valeurs (1240, 856, 623…) sont fausses.
- Vérifier à l'écran les titres longs (og1 à og7, nw1, nw2, nw4).
- Supprimer les restes du gabarit Expo dans `assets/images` s'ils ne servent à rien.

### A6 : répétition (vendredi)
- Lancer les tests Maestro `onboarding`, `lesson`, `offline-lesson` et `certificate` sur le build preview.
- Passer les cases clés de `docs/qa/verifications-manuelles.md` : démarrage sur réseau coupé, pastille « En haoussa », certificat (lien de vérification, PDF, WhatsApp).
- Télécharger à l'avance gk2 et zw1 pour pouvoir les montrer en mode avion.
- Préparer le compte de démo (créé par la partie B) : onboarding fait, une série en cours, un module à moitié fait.

## Après samedi
- Contrôle d'accès réel par une RPC (`karatou_has_track_access`) et achat via une page web CinetPay, avec retour dans l'app par lien profond.
- Vue « Mon espace partenaire » côté apprenant ; agenda de cohorte en lecture seule pour les formations hybrides.
- Mode Kids : profil enfant, sans ligue ni parrainage, avec suivi parent.
- Traduction en EN et HA des étapes interactives.
- Les 3 décisions d'accessibilité en attente : plafond de police ×1,3, icônes or, titres or-700.

## Fini quand
Typecheck, lint et tests sont verts. L'APK preview est installé sur le téléphone de démo. Le déroulé de démo a été joué deux fois de suite sans accroc, dont une fois en mode avion.
