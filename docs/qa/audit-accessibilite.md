# Audit d'accessibilité (S9) — 2026-12-06

Audit du code (statique) contre la règle 7 de `CLAUDE.md` et WCAG 2.1 AA.
Ne remplace pas le passage TalkBack / VoiceOver sur appareil
(voir `verifications-manuelles.md` §3).

## Ce qui est en place

- **Cibles tactiles** : boutons, puces, options, flèches d'ordre, retour et
  œil du mot de passe font ≥ 44 pt (`min-h-[44px]`, `h-11 w-11`, `hitSlop`).
- **Libellés** : les 27 fichiers à `Pressable` ont `accessibilityRole` et
  `accessibilityLabel` (seule exception, le choix de pays en `radio`, lu par son texte).
  Interrupteurs, champs de saisie et avatar sont libellés.
- **États** : `selected`, `checked`, `disabled`, `busy` renseignés ; erreurs et
  résultats annoncés (`accessibilityLiveRegion` / `role="alert"`, 15 endroits).
- **Titres** : `Text` variantes titre → `accessibilityRole="header"`.
- **Animations** : `useReducedMotion` / `ReduceMotion.System` sur la feuille,
  le feedback de leçon et les nœuds de parcours.
- **Textes** : aucune chaîne en dur hors écran de démo `app/dev/`.

## Corrigé dans cette branche

| Problème | Contraste avant | Correction |
|---|---|---|
| Bouton `ghost` (« Mot de passe oublié ? », « Gérer les téléchargements »…) bleu-500 sur fond gris-50 | 4,31 : 1 ❌ | bleu-600 → 6,44 : 1 |
| Placeholder des champs et du choix de pays en gris-400 | 2,43 à 2,54 : 1 ❌ | gris-500 → 4,63 : 1 |
| « Niveau supérieur » en or-700 sur or-50 (texte 13 px) | 3,83 : 1 ❌ | orange-700 → 4,90 : 1 |
| Indicateurs de chargement muets (profil, réglages du profil, lecteur de leçon, nouveau mot de passe) | — | `accessibilityLabel` « Chargement… » / « Chargement de la leçon » |
| Écran de chargement de leçon : libellé sur une `View` non accessible (ignoré par iOS) | — | `accessible` ajouté |

Contrastes recalculés sur `src/theme/tokens.js`. Le reste du texte passe :
gris-500 4,63 · gris-600 7,23 · vert-700 5,25 · rouge-700 6,19 · orange-700 4,96 ·
blanc sur bleu-500 4,51 (sur fond gris-50 / blanc).

## À décider

1. **Taille de police plafonnée à ×1,3** (`Text`, `TextField`). Respecte la taille
   système mais bloque les très grandes tailles, que WCAG 1.4.4 demande jusqu'à ×2.
   Passer à ×2 demande de vérifier chaque écran sur 360 × 640 (cartes de module,
   ligue, barre d'onglets). Proposition : ×1,6 pour le texte courant, ×1,3 gardé
   pour les titres `display`/`h1`, après test sur appareil.
2. **Icônes en or-500 / orange-500 sur blanc** (médaille de certificat, flamme de série) :
   2,4 à 2,8 : 1, sous le 3 : 1 des éléments graphiques. Acceptable tant que l'icône
   est décorative et que le statut est aussi écrit (c'est le cas aujourd'hui).
   À garder en tête si une icône devient la seule information.
3. **Titres en or-700** (« +X XP » sur l'écran de fin) : 3,83 : 1, conforme seulement
   parce que le texte est grand (26 px gras). Ne pas réutiliser or-700 pour du petit texte.

## Non vérifiable sans appareil

- Ordre de lecture et focus dans le lecteur de leçon (feuille de feedback, association).
- Lecteur YouTube (`react-native-youtube-iframe`) : contrôles accessibles ou non.
- Annonces réelles des régions live sur Android (TalkBack est moins fiable qu'iOS).
