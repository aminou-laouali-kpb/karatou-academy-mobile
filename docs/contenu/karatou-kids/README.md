# Karatou Kids : contenu pilote

Une rubrique pour les 6-18 ans dans la même app, avec les mêmes comptes et le même catalogue.
Pour la démo, 3 modules ont chacun **1 leçon pilote complète en FR, EN et HA**. Leurs autres
leçons existent en titre seulement, pour montrer la suite prévue.

| Fichier | Contenu |
|---|---|
| `lecons-pilotes.md` | Les 3 leçons, champ par champ, dans l'ordre du studio : **c'est le fichier à ouvrir pour coller** |
| `lecons-pilotes.json` | La source : rubrique, modules, titres des leçons en 3 langues, et les 3 leçons au format `LessonContent` |

Rien ici ne touche au schéma Supabase : ce sont des **données** (rubrique, modules, cours,
`lesson_content`), saisies depuis l'admin du web.

## Mise en place

> **Publié le 22 décembre 2026** : la rubrique, les 3 modules et les leçons `ks1`, `km1`, `ki1`. Le script
> ci-dessous ne peut pas être relancé tel quel (il s'arrête sans rien écrire) ; pour corriger une leçon,
> passer par `/admin`.

**Le plus rapide** : `node scripts/kids-catalogue-sql.mjs > kids.sql`, relire le fichier, puis
l'exécuter en admin. Il crée la rubrique, les 3 modules et les 12 cours en une fois : les 3 leçons
écrites sont publiées, les 9 cours qui n'ont qu'un titre restent en brouillon (invisibles).
Dès que c'est fait, tout est visible sur le web et sur le mobile.

Un module n'a alors qu'une leçon publiée : la finir donne droit au certificat du module.

**À la main** (environ 30 minutes, admin plateforme connecté au vrai Supabase) :

1. **Rubrique** : dans `/admin` (gestion du contenu), créer la rubrique **Karatou Kids** et la publier.
   Les rubriques n'ont pas de traduction : le nom reste « Karatou Kids » dans les 3 langues,
   ce qui convient pour un nom de marque.
2. **Modules** : créer les 3 modules dans cette rubrique, avec le slug, l'emoji, le niveau,
   les titres et les traductions EN et HA du tableau ci-dessous (et du JSON). Ajouter les
   4 cours de chaque module, avec leurs titres et descriptions. Publier.
3. **Leçons pilotes** : dans `/admin/lecons`, choisir le module puis la leçon 1, et coller
   FR, EN et HA depuis `lecons-pilotes.md`. Cliquer sur **Enregistrer**. Les clés de quiz
   sont mises à jour par le déclencheur, rien d'autre à faire.
4. **Mobile** : rien à coder. Pour un adulte, le filtre « Karatou Kids » apparaît dans l'onglet
   Apprendre. En mode Kids, l'app ne montre que cette rubrique (slug `karatou-kids`). Le catalogue se rafraîchit au retour dans l'app.
5. **Avant la démo** : faire la leçon pilote en entier sur un téléphone, en FR puis en HA.

| Slug | Emoji | Âges | FR | EN | HA |
|---|---|---|---|---|---|
| `kids-securite-telephone` | 🛡️ | 12-18 | Mon téléphone, en sécurité | Staying Safe on My Phone | Tsaron Kai a Waya |
| `kids-compter-marche` | 🧮 | 8-11 | Compter au marché | Counting at the Market | Lissafi a Kasuwa |
| `kids-ia-jeunes` | 🤖 | 13-18 | L'IA expliquée aux jeunes | AI for Young People | AI ga Matasa |

Niveau : Débutant / Beginner / Mai farawa (le libellé déjà utilisé dans le catalogue).

## Comment le contenu a été écrit

- Tutoiement en FR. En HA, le pluriel **« ku »**, neutre en genre, comme dans le catalogue adulte.
- Prénoms nigériens, filles et garçons. Villes : Zinder, Maradi (Maraɗi), Tahoua (Tawa).
- Aucune statistique. Les prix sont **présentés comme des exemples**. Les coupures en FCFA
  citées sont les pièces et billets courants.
- Le module A répète toujours le réflexe **« stop, non, parle »** et renvoie vers un adulte de
  confiance. Le contenu ne cherche jamais à faire peur.
- Le module C reprend le vocabulaire du module adulte « L'IA expliquée simplement » : reconnaître,
  prédire, produire / ganewa, hasashe, samarwa / « ka'idar da ba ta canzawa ».
- Vérifié avec le moteur mobile (`lessonToSteps`)  et gardé par un test (`pilotLessons.test.ts`) : aucune carte de
  plus de 60 mots, aucune question rejetée, 4 paires pour le jeu d'association, même ordre de
  réponses dans les 3 langues.

## À relire par un locuteur natif haoussa

- Tout le haoussa est un **premier jet**.
- **Compter au marché** : à l'oral au Niger, les prix se disent souvent en **dala**
  (1 dala = 5 FCFA). La leçon dit les montants en francs, comme ils sont écrits sur les pièces.
  Faut-il ajouter une carte « 100 F = dala ashirin » ? À décider avec le relecteur, et avec un
  enseignant pour le niveau.
- Ajouts du 22 décembre 2026, à relire en priorité : la section 4 et la fin de la section 3 de la
  leçon ks1, « sefa » devant les montants de km1, et l'accord d'un parent dans ki1.
- `'yar` ou `ƴar` : les deux graphies existent, l'app écrit `'y` partout. À trancher.
- Les termes « kuɗin ƙarfe » (pièce), « takardar kuɗi » (billet), « madannin rubutu » (clavier)
  et « babban mutum amintacce » (adulte de confiance) sont à confirmer.

## Pas encore fait

- Les vidéos : les champs restent vides, et la leçon marche sans vidéo, y compris hors ligne.
- Les images (pièces et billets pour le module B) : possible plus tard via `interactive_steps` (`imageUrl`).
- La protection des comptes enfants (consentement parental, pseudonymes, ligues désactivées
  pour Kids) : c'est un développement à faire dans le repo web, la phase 2.
