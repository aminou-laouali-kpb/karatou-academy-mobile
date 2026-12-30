# Fiche Google Play Console — brouillon FR / EN

Limites Google : titre 30, description courte 80, description complète 4000. Pas d'emoji ni de « n°1 / gratuit » en majuscules dans le titre (règles de métadonnées).

## Configuration de l'app

| Champ | Valeur |
|---|---|
| Package | `academy.karatou.app` (app.json) |
| Langue par défaut | Français (France) – fr-FR [SUPPOSITION] ; traduction ajoutée : English (United States) – en-US |
| Type | Application · Gratuite |
| Catégorie | Éducation |
| Tags | Jusqu'à 5 dans la liste Google, ex. « Éducation », « Cours en ligne » [SUPPOSITION] |
| E-mail de contact | [À FAIRE] adresse support publique (obligatoire) |
| Site web | `https://karatou.academy` [SUPPOSITION] |
| Politique de confidentialité | `https://verify.karatou.academy/privacy` |
| Suppression de compte (URL) | [À FAIRE] voir README, bloquant n° 2 |

## Contenu de l'app (Policy > App content)

| Section | Réponse proposée |
|---|---|
| Accès à l'app | « Toutes les fonctionnalités nécessitent une connexion » → fournir le compte de démo [À FAIRE] |
| Annonces | Non, l'app ne contient pas de publicité |
| Classification du contenu (IARC) | Catégorie « Référence, actualités ou éducation » ; toutes les réponses Non (violence, sexe, langage, drogues, jeux d'argent). Interaction entre utilisateurs : **Non** (pas de chat) ; partage d'infos : les noms apparaissent dans la ligue [SUPPOSITION : répondre « Non » à « échange de contenus » car pas de contenu libre]. Résultat attendu : PEGI 3 / Tout public |
| Public cible | **13 ans et plus** [SUPPOSITION]. Inclure moins de 13 ans déclenche la politique « Familles » (SDK certifiés, pas de PostHog sans réglages, etc.) : à éviter en v1 |
| Appli d'actualités | Non |
| Applis gouvernementales | Non |
| Fonctionnalités financières | Aucune |
| Santé | Aucune |
| Data safety | voir [google-data-safety.md](google-data-safety.md) |
| ID publicitaire | **Non** utilisé [SUPPOSITION : vérifier qu'aucune dépendance n'ajoute `com.google.android.gms.permission.AD_ID` dans le manifeste fusionné ; sinon la retirer via `android.blockedPermissions`] |

---

## 🇫🇷 Français

**Titre (30)** : `Karatou Academy : cours d'IA` (28)

**Description courte (80)** :
> Leçons de 5 min sur l'IA, en français, anglais et haoussa. Même hors ligne.

**Description complète** : identique à la description App Store FR (voir [fiche-app-store.md](fiche-app-store.md)). Ajouter en tête, pour le référencement Play :
```
Apprends l'intelligence artificielle et le numérique avec des cours courts, interactifs et gratuits.
```

**Notes de version (test interne)** : `Première version de test interne. Signalez les problèmes via « Envoyer un commentaire » sur la page Play de test.`

---

## 🇬🇧 English

**Title (30)**: `Karatou Academy: AI courses` (27)

**Short description (80)**:
> 5-minute AI lessons in English, French and Hausa. Works offline too.

**Full description**: same as the App Store EN description, with this opening line:
```
Learn artificial intelligence and digital skills with short, interactive, free courses.
```

---

## Éléments graphiques [À FAIRE]

| Élément | Format |
|---|---|
| Icône | 512×512 PNG 32 bits, ≤ 1 Mo (exporter depuis `assets/images/icon.png`) |
| Image de présentation | 1024×500 JPG/PNG, sans texte essentiel sur les bords |
| Captures téléphone | 2 à 8, 16:9 ou 9:16, côté 320–3840 px ; même ordre que l'App Store, versions FR et EN |
| Vidéo | Facultative (lien YouTube) |
