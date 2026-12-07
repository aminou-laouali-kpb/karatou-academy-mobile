# Produire un cours Karatou Academy écrit en haoussa (+ voix off)

> Guide réutilisable, à suivre par une personne ou à donner à une IA.
> But : un module **pensé et écrit en haoussa** (pas une traduction mot à mot du
> français), prêt à insérer dans `karatou_courses.lesson_content.ha`, avec les
> scripts de voix off à générer avec l'API de synthèse vocale Namu AI
> (voix haoussa « Nadia »).
>
> Promesse de la bêta : **au Niger, on doit pouvoir apprendre en haoussa.**

Sommaire

1. [Cadre pédagogique](#1-cadre-pédagogique)
2. [Règles d'écriture en haoussa](#2-règles-décriture-en-haoussa)
3. [Format de sortie exact](#3-format-de-sortie-exact)
4. [Voix off avec l'API Namu AI](#4-voix-off-avec-lapi-namu-ai)
5. [Prompt maître (à copier-coller)](#5-prompt-maître-à-copier-coller)
6. [Exemple travaillé : « Kare kai daga zamba ta waya »](#6-exemple-travaillé--kare-kai-daga-zamba-ta-waya)
7. [Check-list de production, du script à l'app](#7-check-list-de-production-du-script-à-lapp)

---

## 1. Cadre pédagogique

### Public

| Critère | Ce qu'on suppose |
|---|---|
| Qui | Jeunes et adultes d'Afrique de l'Ouest, **Niger d'abord** (Maradi, Zinder, Tahoua, Niamey…), hausaphones |
| Niveau scolaire | Hétérogène : certains lisent le haoussa avec peine, beaucoup l'ont surtout **parlé**. La vidéo (oral) porte le cours, le texte le confirme |
| Appareil | Android d'entrée de gamme, petit écran, data chère, réseau intermittent |
| Motivation | Utilité immédiate : gagner ou protéger de l'argent, trouver du travail, mieux gérer une activité |

### Format d'un module

| Élément | Règle |
|---|---|
| Module | **5 à 8 leçons**, une progression du plus simple au plus utile |
| Leçon | **≤ 10 min** au total (vidéo + étapes + quiz) |
| Vidéo | **3 à 6 min**, une seule idée principale |
| Objectif | **Un seul objectif par leçon**, formulé en « Bayan wannan darasi, za ku iya… » (« Après cette leçon, vous saurez… ») |
| Quiz | 3 à 5 questions, chacune avec une explication |
| Certificat | Obtenu après toutes les leçons : le module doit couvrir ce que son titre promet |

### Comment l'app découpe une leçon (à savoir pour écrire)

Le moteur (`src/lesson-engine/lessonToSteps.ts`) transforme le corps de leçon en étapes, dans cet ordre :

```
intro (titre + objectif) → vidéo → pour chaque section : cartes « explication » + 1 question
→ exemple (prédire puis révéler) → pratique (check-list) → questions restantes
→ glossaire (jeu d'association, 4 paires max) → réflexion → récap (titres des sections)
```

Conséquences pour l'auteur :

- **Une carte ≈ 60 mots au plus.** Un paragraphe (séparé par une ligne vide, `\n\n`) = une carte. Un paragraphe trop long est coupé entre deux phrases : mieux vaut couper soi-même.
- **La question n°1 suit la section 1, la n°2 la section 2…** Écrivez chaque question pour qu'elle vérifie la section qui la précède. Les questions en trop arrivent après la pratique.
- **Les titres de sections forment le récap final** : ils doivent se lire comme 3 ou 4 messages clés, pas comme « Partie 1 ».
- **Glossaire** : seules les 4 premières entrées servent au jeu d'association ; définitions courtes (≤ 12 mots), sinon l'écran déborde.
- **Hors ligne**, l'étape vidéo est sautée : le texte doit suffire à comprendre l'essentiel.

### Exemples concrets, sans jargon

Ancrer chaque notion dans la vie au Niger / en Afrique de l'Ouest :

| Thème | Exemples utilisables |
|---|---|
| Argent | Mobile money, adashe (tontine), crédit de recharge, transfert à la famille |
| Commerce | Marché (Katako à Niamey, grand marché de Maradi), boutique de quartier, vente sur WhatsApp |
| Agriculture | Mil, sorgho, niébé, oignon, saison des pluies, prix au marché |
| Administration | Acte de naissance, carte d'identité, inscription scolaire, mairie |
| Vie numérique | WhatsApp, Facebook, appels, SMS, photos, YouTube |

Règles :

- Prénoms locaux et variés, hommes et femmes (Malam Sani, Hajiya Fati, Aisha, Ibrahim, Zainab, Abdou…).
- **Aucun chiffre inventé.** Toute statistique doit avoir une source citée dans la fiche de production (pas forcément dans le texte de l'apprenant). Sans source : on ne met pas de chiffre.
- Les montants dans les exemples (« 50 000 FCFA ») sont **fictifs et présentés comme tels** ; ne jamais affirmer un tarif réel d'opérateur, de banque ou d'application sans le vérifier.
- Pas de nom de marque mis en cause dans un exemple d'arnaque (on dit « kamfanin waya », la compagnie de téléphone).

### Termes techniques (IA, WhatsApp, Internet…)

| Cas | Règle | Exemple |
|---|---|---|
| Nom propre / marque | Garder tel quel, jamais traduit | WhatsApp, YouTube, Facebook |
| Terme déjà courant à l'oral | Garder l'emprunt, l'expliquer **une fois** à sa première apparition | « AI (Ƙirƙirarriyar Basira) », « mobile money » |
| Mot haoussa usuel existe | Préférer le mot haoussa | bayanai (données), saƙo (message), lambar sirri (PIN) |
| Terme rare et inutile | Le supprimer, décrire l'idée | « algorithme » → « matakan da kwamfuta ke bi » |

Expliquer un terme = une phrase simple + un exemple du quotidien, puis l'ajouter au glossaire de la leçon.

---

## 2. Règles d'écriture en haoussa

### Orthographe standard (Boko)

- **Lettres crochetées obligatoires** : `ɓ` `ɗ` `ƙ` `ƴ` (et majuscules `Ɓ` `Ɗ` `Ƙ` `Ƴ`). « Kuɗi », pas « kudi » ; « ƙarfi », pas « karfi ». Le sens peut changer.
- **Apostrophe pour le coup de glotte** : `'yan`, `ma'aikaci`, `ta'aziyya`, `ƙasa'`… Utiliser l'apostrophe droite `'` (ou la typographique `’`, mais **une seule des deux dans tout le module**).
- Pas de tons ni de voyelles longues notés (convention de l'orthographe courante) ; si une ambiguïté gêne, reformuler.
- Vérifier le clavier : Gboard (disposition « Hausa ») ou un correcteur ; un texte sans crochets est **refusé en relecture**.

> Attention : l'échantillon existant `src/lesson-engine/samples/ia-c1.json` (version `ha`) contient des mots sans lettres crochetées (« karfi », « kasashe ») et s'adresse à l'apprenant au singulier (« kai »). Ne pas le prendre comme modèle d'orthographe.

### Forme d'adresse : « ku » partout

**Recommandation : vouvoyer avec `ku` (2e pers. du pluriel) dans tout le contenu de cours.**

Pourquoi :

1. **Neutre en genre.** Le singulier distingue homme (`ka`, `kai`) et femme (`ki`, `ke`). Un texte au masculin exclut la moitié des apprenantes ; alterner alourdit. `ku` règle le problème.
2. **Respectueux.** Le pluriel de politesse convient à un public adulte, y compris aux aînés.
3. **Naturel pour une voix off** qui parle « à la classe ».

À noter : l'interface de l'app (`src/i18n/locales/ha.json`) utilise aujourd'hui `ka` (« Fara darasinka na farko »). Le contenu de cours peut être en `ku` sans conflit, mais l'équipe doit trancher si l'interface doit s'aligner.

Formes à utiliser : `ku`, `kun`, `kuka`, `za ku`, `kada ku`, `-ku` / `-nku` (darasinku, wayarku), `muku` / `ku` (complément).

### Style

- Phrases courtes : **≤ 15 mots** en moyenne, une idée par phrase.
- Voix active, verbes concrets. « Ku kashe wayar » plutôt qu'une tournure abstraite.
- Pas de proverbes ou d'expressions trop régionales (Kano vs Maradi) sans validation du relecteur.
- Chiffres dans le **texte écrit** : en chiffres (« 50 000 FCFA ») ; dans la **voix off** : en toutes lettres (voir §4).

### Mini-glossaire recommandé

À compléter au fil des modules ; garder **le même mot partout**. Les entrées marquées ⚠ sont à confirmer par le relecteur natif.

| Français | Haoussa recommandé | Remarque |
|---|---|---|
| Intelligence artificielle (IA) | **AI** ; à la 1re mention : « AI (Ƙirƙirarriyar Basira) » | ⚠ « Ƙirƙirarriyar Basira » est employé dans certains médias ; vérifier l'usage courant |
| Données | bayanai | Déjà utilisé dans l'app (« AI da Bayanai ») |
| Internet | yanar gizo / intanet | L'app utilise « yanar gizo » |
| Application (mobile) | manhaja | Déjà utilisé dans l'app |
| Téléphone | waya | |
| Message / SMS | saƙo / saƙon tes | ⚠ « saƙon tes » usage oral |
| Code secret, PIN | lambar sirri (PIN) | |
| Mot de passe | kalmar sirri | |
| Compte | asusu | |
| Mobile money | mobile money (kuɗin waya) | ⚠ garder l'emprunt, l'oral l'utilise |
| Arnaque | zamba ; arnaqueur(s) : ɗan zamba / 'yan zamba | |
| Sécurité | tsaro | |
| Télécharger | sauke | |
| Ordinateur | kwamfuta | |
| Vidéo | bidiyo | |
| Leçon | darasi (pl. darussa) | Comme l'app |
| Certificat | takardar shaida | Comme l'app |
| Question(s) | tambaya / tambayoyi | |
| Débutant / Intermédiaire / Avancé | Mai farawa / Matsakaici / Ci gaba | Libellés de l'app |

### Check-list de relecture native (obligatoire avant publication)

Le relecteur est un locuteur natif du haoussa **du Niger** (idéalement un deuxième relecteur du Nigeria pour les termes divergents). Il coche chaque ligne pour chaque leçon :

- [ ] Toutes les lettres crochetées (ɓ ɗ ƙ ƴ) et apostrophes sont présentes et justes.
- [ ] L'adresse est en `ku` partout (titre, objectif, quiz, réflexion, voix off).
- [ ] Le texte sonne naturel à l'oral nigérien ; aucune tournure « traduite du français ».
- [ ] Les termes suivent le glossaire ci-dessus ; un terme nouveau est ajouté au glossaire.
- [ ] Chaque question a **une seule** bonne réponse, sans piège de langue.
- [ ] Les exemples sont crédibles au Niger (lieux, prénoms, montants fictifs plausibles).
- [ ] Aucun chiffre ni affirmation non sourcé ; rien sur un produit réel qui n'ait été vérifié.
- [ ] Le script de voix off a été **écouté** après génération (prononciation, coupures, nombres).
- [ ] Nom du relecteur + date notés dans la fiche de production.

---

## 3. Format de sortie exact

Deux livrables par module : **les champs catalogue** (module + leçons) et **le corps de chaque leçon** (`lesson_content.ha`).

### 3.1 Où ça vit dans la base (pour info, on ne touche pas au schéma)

| Donnée | Table / colonne | Langue haoussa |
|---|---|---|
| Titre, sous-titre, description, niveau du module | `karatou_modules` (`title`, `subtitle`, `description`, `level`) | `karatou_modules.translations.ha.{title,subtitle,description,level}` |
| Titre, description d'une leçon | `karatou_courses` (`title`, `description`) | `karatou_courses.translations.ha.{title,description}` |
| Durée d'une leçon | `karatou_courses.duration` (ex. `"8 min"`) | commune à toutes les langues |
| Corps de leçon | `karatou_courses.lesson_content` | `lesson_content.ha` (objet ci-dessous) |

Les colonnes de base (`title`, `description`…) sont en **français** ; un champ manquant dans `translations.ha` s'affiche en français. Un corps manquant en `ha` est remplacé par le français, puis l'anglais (voir `src/features/lesson/api.ts`). Un module « haoussa natif » doit donc quand même avoir au minimum un titre français : le faire traduire **depuis** le haoussa.

### 3.2 Squelette catalogue (à remplir)

```json
{
  "module": {
    "slug": "kebab-case-en-ascii",
    "title": "Titre FR (traduit du haoussa)",
    "translations": {
      "ha": {
        "title": "Taken kwas ɗin (≤ 40 haruffa)",
        "subtitle": "Jimla ɗaya mai bayyana amfanin kwas ɗin (≤ 70 haruffa)",
        "description": "Jimloli 2–3: me za ku koya, ga wa aka yi shi, me za ku iya yi a ƙarshe.",
        "level": "Mai farawa"
      }
    }
  },
  "lessons": [
    {
      "display_order": 1,
      "duration": "8 min",
      "title": "Titre FR",
      "translations": {
        "ha": {
          "title": "Taken darasi (≤ 45 haruffa)",
          "description": "Jimla ɗaya: abin da darasin zai koya muku."
        }
      }
    }
  ]
}
```

`level` en base est souvent le libellé français (`Débutant`, `Intermédiaire`, `Avancé`) ; en `translations.ha.level`, utiliser `Mai farawa`, `Matsakaici` ou `Ci gaba`.

### 3.3 Corps de leçon `lesson_content.ha`

Règles du parseur (`src/lesson-engine/lessonContent.ts`) :

| Champ | Type | Obligatoire ? | Ce qui se passe s'il est faux |
|---|---|---|---|
| `title` | texte | **oui** | sans titre → leçon rejetée (`null`) |
| `objective` **ou** `content` | texte / liste | **au moins l'un** | sans les deux → leçon rejetée |
| `id` | texte | conseillé | même identifiant dans `fr`, `en`, `ha` |
| `lessonNumber` | nombre | conseillé | défaut `1` |
| `video.{fr,en,ha}` | URL YouTube | conseillé | `ha` vide → repli sur la vidéo FR |
| `content[]` | `{title, body}` | conseillé | section sans titre ni texte ignorée |
| `quiz[]` | `{question, options[{key,text}], answer, explanation}` | conseillé | question retirée si < 2 options **ou** si `answer` n'est pas une `key` des options |
| `example` | `{title, challenge, solution, impact}` | conseillé | étape affichée seulement si `challenge` **et** `solution` |
| `practice` | `{title, instructions[], observation}` | conseillé | étape affichée seulement s'il y a des instructions |
| `glossary[]` | `{term, definition}` | conseillé | entrée sans terme ou définition ignorée ; jeu affiché dès 2 entrées |
| `reflection` | texte | conseillé | |

URL vidéo : la forme `https://www.youtube.com/embed/<ID11>` (comme les leçons existantes) ; `watch?v=`, `youtu.be/` et `shorts/` sont aussi reconnus.

Exemple complet annoté (les commentaires `//` sont pour la lecture : **les retirer**, le JSON réel n'en accepte pas) :

```jsonc
{
  "id": "zamba-c1",                       // même id dans fr / en / ha
  "lessonNumber": 1,
  "title": "Gane alamun kiran zamba",     // OBLIGATOIRE
  "objective": "Bayan wannan darasi, za ku iya gane alamomi uku na kira ko saƙon zamba, kafin ku aika kuɗi ko ku bayar da lambar sirrinku.",
  "video": {
    "fr": "",
    "en": "",
    "ha": "https://www.youtube.com/embed/XXXXXXXXXXX"   // vidéo non répertoriée, ID de 11 caractères
  },
  "content": [                            // 3 sections ; \n\n = nouvelle carte (≤ 60 mots)
    { "title": "...", "body": "Sakin layi na farko.\n\nSakin layi na biyu." }
  ],
  "example": { "title": "...", "challenge": "Situation + question", "solution": "Ce qu'il faut faire", "impact": "Le résultat" },
  "practice": { "title": "...", "instructions": ["Mataki 1", "Mataki 2"], "observation": "Ce qu'on remarque" },
  "quiz": [                               // q1 après section 1, q2 après section 2…
    {
      "question": "...?",
      "options": [ { "key": "a", "text": "..." }, { "key": "b", "text": "..." }, { "key": "c", "text": "..." } ],
      "answer": "b",                      // doit être une des keys
      "explanation": "Pourquoi b est juste (1–2 phrases)."
    }
  ],
  "glossary": [ { "term": "zamba", "definition": "≤ 12 kalmomi" } ],   // 2 à 4 entrées
  "reflection": "Tambaya ɗaya mai sa a yi tunani a kan rayuwar ku."
}
```

La version complète et valide de cette leçon est au §6.2.

### 3.4 Contrôle rapide avant envoi

- JSON valide (`python3 -m json.tool fichier.json` ou un validateur en ligne hors données personnelles).
- `answer` ∈ `options[].key` pour chaque question.
- Chaque paragraphe ≤ 60 mots ; 3 sections ; 3 à 5 questions ; 2 à 4 entrées de glossaire.
- Mêmes `id` et `lessonNumber` que les versions `fr` / `en` de la même leçon.

---

## 4. Voix off avec l'API Namu AI

La voix off est produite avec l'**API de synthèse vocale Namu AI** (pas avec ElevenLabs). Ce qui suit s'appuie sur la documentation de l'API ; si un comportement diffère, la documentation fait foi.

### 4.1 Longueur cible

Débit visé : **130 à 150 mots/min** (un peu plus lent que la conversation, pour des apprenants qui écoutent sur un petit haut-parleur). Le haoussa compte souvent plus de mots courts que le français : mesurer la durée réelle de la première scène (en-tête `X-Audio-Seconds`, voir §4.6) et ajuster.

| Durée vidéo | Mots du script |
|---|---|
| 3 min | 390 – 450 |
| 4 min | 520 – 600 |
| 5 min | 650 – 750 |
| 6 min | 780 – 900 |

### 4.2 Structure d'un script : des scènes de moins de 2 000 caractères

L'API accepte **au plus 2 000 caractères par requête**. On découpe donc chaque script en scènes de **~1 500 caractères** (marge de sécurité), **une requête par scène**, puis on assemble les fichiers dans le logiciel de montage.

| Scène | Durée | Contenu |
|---|---|---|
| 01 Accroche | 15–20 s | Une situation vécue (« Wayarku ta yi ƙara… ») |
| 02 Objectif | 10 s | « A wannan darasi, za ku koyi… » |
| 03–05 Une scène par section | 45–75 s chacune | Reprend `content[]`, avec un exemple |
| 06 Exemple | 30–45 s | Histoire de `example` |
| 07 Récap + appel à l'action | 15–20 s | Les 3 messages clés, « ku amsa tambayoyin da ke ƙasa » |

Les scènes courtes peuvent être regroupées (ex. 01 + 02) tant que le total reste sous ~1 500 caractères. Chaque scène est un fichier texte **qui ne contient que le texte à lire** : les indications de montage (`[ÉCRAN : …]`) restent dans le script maître, jamais dans le fichier envoyé à l'API (elles seraient lues à voix haute).

### 4.3 Pauses : ponctuation, pas de balises

L'API ne documente **ni balises SSML** (`<break …/>` d'ElevenLabs et autres), **ni réglages** de type stability / similarity / style. Ne pas en mettre : au mieux ignorées, au pire lues.

Pour rythmer la voix :

- **Phrases courtes** (≤ 15 mots) : chaque point crée une pause naturelle.
- **Paragraphes séparés par une ligne vide** pour une pause plus longue entre deux idées.
- Virgules et deux-points pour les respirations ; points d'interrogation pour l'intonation des questions.
- Pour une vraie pause longue (avant une question posée à l'apprenant, entre deux scènes), **couper en deux scènes** et laisser le silence au montage.

### 4.4 Nombres, emprunts, prononciation

- **Nombres en toutes lettres** dans le script : « sefa dubu hamsin » (50 000 FCFA), « kashi goma cikin ɗari » (10 %). Jamais de chiffres, de « % », de « FCFA » bruts.
  - Repères : ɗaya, biyu, uku, huɗu, biyar, shida, bakwai, takwas, tara, goma, ashirin (20), hamsin (50), ɗari (100), dubu (1 000), miliyan (1 000 000). ⚠ Faire valider les composés (ex. « dubu ɗari biyar » = 500 000).
- **Sigles** : tester « AI » ; si la lecture est mauvaise, l'écrire comme il se dit (« Ei Ai »). Idem « PIN » → « pin ».
- **Marques** : WhatsApp → tester tel quel ; si mal prononcé, « Wasap » dans le script seulement (le texte de l'app garde l'orthographe officielle).
- **Termes français/anglais en pleine phrase** : un par phrase au plus, et l'équivalent haoussa juste après : « mobile money, wato kuɗin waya, … ».
- Tenir un **lexique de prononciation** partagé (mot écrit → graphie qui sonne juste avec la voix choisie).
- Toujours **écouter** les noms de lieux (Yamai, Maradi, Damagaram) et de personnes.

### 4.5 Voix et persona du narrateur

| Voix (`voice`) | Profil | Usage |
|---|---|---|
| `nadia` (défaut) | Voix féminine chaleureuse, haoussa | **Voix recommandée pour tous les modules haoussa** |
| `mouhamad` | Voix masculine, zarma en premier ; haoussa avec `"language": "ha"` | Second personnage (dialogue), à valider à l'écoute par le relecteur natif |

- **Une seule voix narratrice par module** (Nadia), toujours avec `"language": "ha"`. Ton : grande sœur ou maîtresse de quartier, calme et posée, pas de ton publicitaire.
- Toujours en `ku`. Ouverture fixe possible : « Sannu da zuwa Karatou Academy. »
- **Nadia est la voix d'une personne réelle, utilisée avec son consentement.** Ne jamais la cloner, l'imiter ni l'importer dans un autre outil (ElevenLabs ou autre), et ne l'utiliser que pour les contenus Karatou Academy.

### 4.6 Appel à l'API

| Élément | Valeur |
|---|---|
| Point d'accès | `POST https://api.namuai-lab.com/v1/speech` |
| Authentification | en-tête `Authorization: Bearer $NAMU_API_KEY` (clé avec la permission **`speech`**) |
| Corps JSON | `text` (≤ 2 000 caractères), `voice` (`nadia` / `mouhamad`), `language` (`ha`), `format` |
| Formats | `wav` (défaut : 24 kHz, mono, 16 bits) · `mp3` (64 kbit/s) · `opus` · `json` |
| Durée produite | en-tête de réponse `X-Audio-Seconds` |
| Quota | les secondes d'audio produites sont décomptées du quota mensuel |
| Erreurs | `429` `rate_limited` / `quota_exceeded` : attendre puis réessayer (si quota épuisé, attendre le mois suivant ou augmenter le quota) · `502` `upstream_error` : réessayer, **non facturé** |

**Sécurité de la clé** : `NAMU_API_KEY` vit uniquement sur la machine de production : dans `.env.local` à la racine du repo mobile (ignoré par git), ou dans le shell (`export`). **Jamais** en dur dans un script, jamais dans un fichier commité, **jamais dans l'app ni dans une variable `EXPO_PUBLIC_*`** (ces variables sont embarquées dans l'application et lisibles par tous). La synthèse vocale se fait hors de l'app, pendant la production.

**Mettre la clé en place (une fois)** : dans la console Namu AI, cliquer sur **Copier** à côté de la clé, puis, à la racine du repo mobile :

```bash
echo "NAMU_API_KEY=$(pbpaste)" >> .env.local
```

**Avant de générer**, charger `.env.local` dans le terminal (la clé n'est jamais affichée) :

```bash
set -a; source .env.local; set +a
```

**Tester avec une seule scène** avant de lancer tout un module (≈ 30 s de quota) : générer `lesson-01_scene-01.txt` avec la commande ci-dessous, en `format: "mp3"` pour une écoute rapide, et faire écouter le résultat au relecteur natif.

Une scène :

```bash
# La clé vient de l'environnement : export NAMU_API_KEY=... (jamais dans un fichier commité)
jq -n --rawfile text lesson-01_scene-01.txt \
  '{text: $text, voice: "nadia", language: "ha", format: "wav"}' |
curl -sS --fail-with-body -X POST https://api.namuai-lab.com/v1/speech \
  -H "Authorization: Bearer $NAMU_API_KEY" \
  -H "Content-Type: application/json" \
  --data @- \
  -D lesson-01_scene-01.headers \
  -o lesson-01_scene-01.wav
grep -i '^x-audio-seconds' lesson-01_scene-01.headers
```

Toutes les scènes d'une leçon (fichiers `lesson-NN_scene-MM.txt` dans le dossier courant) :

```bash
#!/usr/bin/env bash
# Usage : NAMU_API_KEY doit être défini dans l'environnement.
set -euo pipefail
: "${NAMU_API_KEY:?Définissez NAMU_API_KEY dans l'environnement}"

for txt in lesson-*_scene-*.txt; do
  out="${txt%.txt}.wav"
  [ -s "$out" ] && { echo "déjà fait : $out"; continue; }

  chars=$(wc -m < "$txt")
  if [ "$chars" -gt 2000 ]; then
    echo "TROP LONG ($chars caractères) : $txt" >&2; exit 1
  fi

  for attempt in 1 2 3; do
    status=$(jq -n --rawfile text "$txt" \
        '{text: $text, voice: "nadia", language: "ha", format: "wav"}' |
      curl -sS -X POST https://api.namuai-lab.com/v1/speech \
        -H "Authorization: Bearer $NAMU_API_KEY" \
        -H "Content-Type: application/json" \
        --data @- -D "${txt%.txt}.headers" -o "$out" -w '%{http_code}')
    case "$status" in
      200) echo "$out : $(grep -i '^x-audio-seconds' "${txt%.txt}.headers" | tr -d '\r')"; break ;;
      429|502) echo "$txt : HTTP $status, nouvel essai dans $((attempt * 20)) s" >&2
               rm -f "$out"; sleep $((attempt * 20)) ;;
      *) echo "$txt : HTTP $status" >&2; cat "$out" >&2; rm -f "$out"; exit 1 ;;
    esac
  done
  [ -s "$out" ] || { echo "Échec après 3 essais : $txt" >&2; exit 1; }
done
```

(Si la réponse est `429 quota_exceeded`, inutile d'insister : la boucle s'arrête après trois essais.)

### 4.7 Export, montage et nommage

- **Pour le montage : `wav`** (24 kHz, mono, 16 bits, format par défaut de l'API). Le logiciel de montage rééchantillonne vers le projet (48 kHz en général).
- `mp3` (64 kbit/s) seulement pour une écoute rapide ou un partage au relecteur.
- Assembler les scènes dans l'ordre, ajouter les silences entre scènes au montage (0,5 à 1,5 s), viser environ −14 LUFS intégrés pour la vidéo finale (référence courante pour YouTube).
- Nommage, par module :

```
<slug-module>/
  lesson-01_script.md          # script maître avec indications [ÉCRAN : …]
  lesson-01_scene-01.txt       # texte lu seul, < 2 000 caractères (viser ~1 500)
  lesson-01_scene-01.wav
  lesson-01_scene-02.txt
  lesson-01_scene-02.wav
  …
```

Pour régénérer une scène : corriger son `.txt`, supprimer son `.wav`, relancer la boucle (les scènes déjà faites sont sautées, ce qui économise le quota).

---

## 5. Prompt maître (à copier-coller)

Remplacer les `{{…}}` avant d'envoyer. Générer **une leçon par message** si l'IA tronque les réponses longues.

```text
Tu es concepteur pédagogique et rédacteur natif en haoussa du Niger pour Karatou Academy,
une app d'apprentissage mobile (vidéos courtes + étapes interactives + quiz) pour des
apprenants d'Afrique de l'Ouest, sur Android d'entrée de gamme avec une data chère.

MISSION
Écris un module complet EN HAOUSSA (pensé en haoussa, pas traduit du français) :
- Sujet : {{SUJET}}
- Apprenants visés : {{PUBLIC — ex. commerçants et jeunes de Maradi et Zinder, peu scolarisés}}
- Nombre de leçons : {{N, entre 5 et 8}}
- Niveau : {{Mai farawa | Matsakaici | Ci gaba}}
- Durée de vidéo par leçon : {{3 à 6}} minutes

RÈGLES DE LANGUE
- Orthographe standard avec lettres crochetées ɓ ɗ ƙ ƴ et apostrophe pour le coup de glotte ('yan, ma'aikaci).
- Adresse TOUJOURS au pluriel de politesse « ku » (jamais ka/ki).
- Phrases courtes (≤ 15 mots), une idée par phrase, aucun jargon.
- Marques gardées telles quelles (WhatsApp, YouTube). Un terme technique gardé en emprunt
  est expliqué une fois et ajouté au glossaire. Termes imposés : {{coller le mini-glossaire}}.
- Exemples concrets du Niger / Afrique de l'Ouest (marché, mobile money, agriculture,
  administration), prénoms locaux hommes et femmes.
- AUCUNE statistique inventée. Si un chiffre serait utile, écris [CHIFFRE À SOURCER: ...].
  N'affirme aucun prix, tarif ou fonctionnalité d'un produit réel : écris [À VÉRIFIER: ...].

LIVRABLES, dans cet ordre
1) PLAN : tableau des {{N}} leçons (numéro, titre ha, objectif en une phrase).
2) CATALOGUE en JSON :
   { "module": { "slug", "title" (FR), "translations": { "ha": { "title", "subtitle", "description", "level" } } },
     "lessons": [ { "display_order", "duration": "8 min", "title" (FR), "translations": { "ha": { "title", "description" } } } ] }
3) Pour CHAQUE leçon :
   a) Le corps de leçon en JSON valide (sans commentaires), avec EXACTEMENT ces clés :
      id, lessonNumber, title, objective, video {fr, en, ha} (chaînes vides),
      content [3 sections {title, body}], example {title, challenge, solution, impact},
      practice {title, instructions [3 à 5], observation},
      quiz [3 à 5 questions {question, options [{key:"a"|"b"|"c", text}], answer, explanation}],
      glossary [2 à 4 {term, definition ≤ 12 mots}], reflection.
      Contraintes : objective commence par « Bayan wannan darasi, za ku iya… » ;
      chaque paragraphe de body ≤ 60 mots, paragraphes séparés par "\n\n" ;
      la question n°k vérifie la section n°k ; answer est toujours une des keys ;
      les titres de sections se lisent comme des messages clés (ils forment le récap).
   b) Le script de voix off (lu par une synthèse vocale haoussa, voix « Nadia ») :
      - {{130–150 × durée}} mots environ, découpé en scènes numérotées
        (=== lesson-NN_scene-MM.txt ===) : Accroche, Objectif, une scène par section,
        Exemple, Récap ;
      - chaque scène fait MOINS DE 1 500 caractères (limite de l'API : 2 000) ;
      - indication visuelle entre crochets au début de chaque scène, ex. [ÉCRAN : ...]
        (elle sera retirée avant la synthèse) ;
      - AUCUNE balise (pas de <break>, pas de SSML) : les pauses viennent des phrases
        courtes, de la ponctuation et des lignes vides entre paragraphes ;
      - TOUS les nombres en toutes lettres en haoussa ; pas de %, pas de FCFA en chiffres ;
      - sigles et marques écrits comme ils se prononcent si nécessaire ;
      - narratrice unique, chaleureuse et posée, qui dit « ku ».
   c) Une liste « À faire vérifier par le relecteur natif » : mots incertains, termes
      nouveaux, chiffres ou faits à sourcer.

Ne mets rien d'autre que ces livrables.
```

---

## 6. Exemple travaillé : « Kare kai daga zamba ta waya »

> Se protéger des arnaques par téléphone et mobile money. Contenu à faire relire par un locuteur natif avant toute publication (§2). Les consignes de sécurité générales ci-dessous (ne jamais donner son code PIN, rappeler le numéro officiel) sont des conseils de prudence courants ; **faire confirmer par l'opérateur** le numéro officiel et la politique exacte avant publication.

### 6.1 Plan du module (6 leçons)

| # | Titre (ha) | Objectif (une phrase) |
|---|---|---|
| 1 | Gane alamun kiran zamba | Reconnaître trois signes d'un appel ou SMS frauduleux |
| 2 | Lambar sirrinku, ta ku ce kaɗai | Ne jamais partager son code PIN ni un code reçu par SMS |
| 3 | Saƙon « an tura muku kuɗi da kuskure » | Vérifier soi-même son solde avant de renvoyer de l'argent |
| 4 | Kiran « ɗan uwanku yana cikin matsala » | Vérifier l'identité d'un proche par un autre canal |
| 5 | Kyaututtuka da ayyuka na ƙarya a WhatsApp | Repérer les faux gains, faux emplois et faux liens |
| 6 | Idan an yi muku zamba: me za ku yi? | Réagir vite : opérateur, blocage, signalement, prévenir les proches |

Catalogue (extrait) :

```json
{
  "module": {
    "slug": "zamba-waya",
    "title": "Se protéger des arnaques par téléphone",
    "translations": {
      "ha": {
        "title": "Kare kai daga zamba ta waya",
        "subtitle": "Ku kare kuɗinku da wayarku daga 'yan zamba",
        "description": "Darussa shida masu sauƙi don gane kira da saƙonnin zamba, kare lambar sirrinku, da sanin abin da za ku yi idan an yi muku zamba.",
        "level": "Mai farawa"
      }
    }
  },
  "lessons": [
    {
      "display_order": 1,
      "duration": "8 min",
      "title": "Reconnaître un appel frauduleux",
      "translations": {
        "ha": {
          "title": "Gane alamun kiran zamba",
          "description": "Alamomi uku da ke nuna cewa kira ko saƙo zamba ne."
        }
      }
    }
  ]
}
```

### 6.2 Leçon 1 : corps de leçon `lesson_content.ha` (JSON valide)

```json
{
  "id": "zamba-c1",
  "lessonNumber": 1,
  "title": "Gane alamun kiran zamba",
  "objective": "Bayan wannan darasi, za ku iya gane alamomi uku na kira ko saƙon zamba, kafin ku aika kuɗi ko ku bayar da lambar sirrinku.",
  "video": {
    "fr": "",
    "en": "",
    "ha": ""
  },
  "content": [
    {
      "title": "'Yan zamba suna neman kuɗinku",
      "body": "'Yan zamba sukan kira ku, ko su aiko muku da saƙo. Suna iya cewa su ma'aikatan kamfanin waya ne, ko na banki, ko ma 'yan uwanku ne.\n\nBurinsu ɗaya ne: su sa ku aika musu kuɗi, ko ku faɗa musu lambar sirrinku. Da zarar sun samu lambar sirrinku, za su iya kwashe kuɗin da ke cikin asusunku."
    },
    {
      "title": "Alamomi uku masu haɗari",
      "body": "Alama ta farko: gaggawa. Suna cewa « Ku yi sauri, yanzu-yanzu! » don kada ku samu lokacin tunani.\n\nAlama ta biyu: kyauta da ba ku nema ba. « Kun ci kyautar 500 000 FCFA! » Amma sai ku fara aika kuɗi kafin ku karɓa.\n\nAlama ta uku: suna neman lambar sirrinku. Kada ku taɓa faɗa wa kowa lambar sirrinku, ko da ya ce shi ma'aikacin kamfani ne."
    },
    {
      "title": "Ku tsaya, ku kashe, ku tabbatar",
      "body": "Ku tsaya ku yi tunani. Kada ku aika komai a lokacin kiran.\n\nKu kashe wayar. Sannan ku kira lambar hukuma ta kamfanin wayarku da kanku, ba lambar da mai kiran ya ba ku ba.\n\nIdan wani ya ce shi ɗan uwanku ne, ku kira shi a tsohuwar lambarsa da kuka sani, ko ku tambayi wani a cikin iyali."
    }
  ],
  "example": {
    "title": "Kiran da Malam Sani ya karɓa",
    "challenge": "Malam Sani yana sayar da kayan sawa a kasuwar Katako, a Yamai. Wani ya kira shi: « Ni ma'aikacin kamfanin waya ne. An tura muku 50 000 FCFA da kuskure. Ku mayar da su yanzu, ko a rufe layinku. » Me ya kamata Malam Sani ya yi?",
    "solution": "Malam Sani bai aika komai ba. Ya duba asusunsa da kansa a wayarsa, bai ga wani kuɗi da ya shigo ba. Ya kashe wayar, sannan ya kira lambar hukuma ta kamfanin. Sun tabbatar masa cewa zamba ce.",
    "impact": "Bai yi asarar ko sisi ba. Ya kuma gargaɗi abokan kasuwancinsa a kasuwa."
  },
  "practice": {
    "title": "Ku shirya wayarku yau",
    "instructions": [
      "Ku nemo lambar hukuma ta kamfanin wayarku, ku ajiye ta a cikin lambobinku.",
      "Ku duba saƙonnin da kuka karɓa a wannan makon: akwai wanda ke da ɗaya daga cikin alamomi ukun?",
      "Ku faɗa wa mutum ɗaya a gidanku alamomi ukun nan."
    ],
    "observation": "Idan kun riga kun ajiye lambar hukuma, ba za ku buƙaci lambar da ɗan zamba ya ba ku ba."
  },
  "quiz": [
    {
      "question": "Me 'yan zamba suke nema a ƙarshe?",
      "options": [
        { "key": "a", "text": "Su ba ku shawara kyauta" },
        { "key": "b", "text": "Kuɗinku ko lambar sirrinku" },
        { "key": "c", "text": "Su gyara muku wayarku" }
      ],
      "answer": "b",
      "explanation": "Duk abin da suka faɗa, burinsu shi ne su karɓi kuɗinku ko lambar sirrinku."
    },
    {
      "question": "Wani ya aiko da saƙo: « Kun ci kyauta! Ku aiko 5 000 FCFA don ku karɓa. » Wace alama ce wannan?",
      "options": [
        { "key": "a", "text": "Kyauta da ba ku nema ba" },
        { "key": "b", "text": "Saƙon gaskiya daga kamfani" },
        { "key": "c", "text": "Saƙo daga ɗan uwa" }
      ],
      "answer": "a",
      "explanation": "Ba ku shiga wata gasa ba, kuma ana neman ku biya kafin ku karɓa: wannan alamar zamba ce."
    },
    {
      "question": "Wani da ya ce shi ma'aikacin kamfanin waya ne ya nemi lambar sirrinku. Me za ku yi?",
      "options": [
        { "key": "a", "text": "Ku faɗa masa da sauri don kada a rufe layinku" },
        { "key": "b", "text": "Ku aika masa lambar ta saƙo" },
        { "key": "c", "text": "Ku ƙi, ku kashe wayar, ku kira lambar hukuma ta kamfanin" }
      ],
      "answer": "c",
      "explanation": "Lambar sirri ta ku ce kaɗai. Ku tabbatar da kanku ta lambar hukuma, ba ta lambar mai kiran ba."
    },
    {
      "question": "Wace dabara ce 'yan zamba suka fi amfani da ita don hana ku tunani?",
      "options": [
        { "key": "a", "text": "Gaggawa" },
        { "key": "b", "text": "Haƙuri" },
        { "key": "c", "text": "Su ce ku kira su gobe" }
      ],
      "answer": "a",
      "explanation": "Suna matsa muku ku yi sauri. Idan an matsa muku, ku tsaya ku yi tunani."
    }
  ],
  "glossary": [
    { "term": "Zamba", "definition": "Yaudara don karɓar kuɗi ko bayanan wani." },
    { "term": "Lambar sirri (PIN)", "definition": "Lambar da ke buɗe asusunku; ku kaɗai ya kamata ku san ta." },
    { "term": "Lambar hukuma", "definition": "Lambar kamfani da ke rubuce a shafinsu ko a kan katinsu." },
    { "term": "Gaggawa", "definition": "Matsi don ku yi abu ba tare da tunani ba." }
  ],
  "reflection": "Akwai wani a cikin danginku ko abokanku da ya taɓa karɓar irin wannan kira? Me za ku faɗa masa yanzu?"
}
```

Ce que l'app en fera : intro → vidéo (quand `video.ha` sera rempli) → section 1 (2 cartes) + question 1 → section 2 (3 cartes) + question 2 → section 3 (3 cartes) + question 3 → exemple Malam Sani → check-list → question 4 → association de 4 termes → réflexion → récap des 3 titres.

### 6.3 Leçon 1 : script de voix off (≈ 4 min, ~560 mots)

> Le texte ci-dessous fait environ 560 mots en 7 scènes (de 280 à 630 caractères), soit environ 4 minutes de voix à 140 mots par minute, sans compter les silences ajoutés au montage. Deux exemples : un appel (Malam Sani, scène 05) et un SMS (Hajiya Fati, scène 06). ⚠ Tout le texte reste à faire relire par un natif.
>
> Script maître `lesson-01_script.md` : les lignes `[ÉCRAN : …]` et `=== lesson-01_scene-MM.txt ===` servent au montage et au découpage, **elles ne vont pas dans les fichiers envoyés à l'API**. Chaque scène fait moins de 1 500 caractères. Pas de balises de pause : les pauses viennent des points et des lignes vides.

```text
=== lesson-01_scene-01.txt ===
[ÉCRAN : une main tient un téléphone qui sonne, numéro inconnu]
Sannu da zuwa Karatou Academy.

Wayarku ta yi ƙara. Lambar ba ku san ta ba. Wani ya ce: « Ku yi sauri, akwai matsala a asusunku! »

Me za ku yi?

[ÉCRAN : titre « Gane alamun kiran zamba »]
A wannan darasi, za ku koyi alamomi uku da ke nuna cewa kira ko saƙo zamba ne. Za ku kuma san abin da za ku yi, kafin ku aika ko sisi.

=== lesson-01_scene-02.txt ===
[ÉCRAN : silhouettes « ma'aikacin kamfani », « banki », « ɗan uwa »]
'Yan zamba sukan kira ku, ko su aiko muku da saƙo. Suna iya cewa su ma'aikatan kamfanin waya ne. Ko na banki. Ko ma 'yan uwanku ne.

Amma burinsu ɗaya ne. Su sa ku aika musu kuɗi, ko ku faɗa musu lambar sirrinku, wato pin ɗinku.

Da zarar sun samu lambar sirrinku, za su iya kwashe kuɗin da ke cikin asusunku.

=== lesson-01_scene-03.txt ===
[ÉCRAN : trois icônes qui apparaissent une par une : horloge, cadeau, cadenas]
Ku saurara da kyau. Ga alamomi uku masu haɗari.

Alama ta farko: gaggawa. Suna cewa: « Ku yi sauri, yanzu-yanzu! » Don kada ku samu lokacin tunani.

Alama ta biyu: kyauta da ba ku nema ba. « Kun ci kyautar sefa dubu ɗari biyar! » Amma sai ku fara aika kuɗi kafin ku karɓa. Wannan ba kyauta ba ce.

Alama ta uku: suna neman lambar sirrinku. Kada ku taɓa faɗa wa kowa lambar sirrinku, ko da ya ce shi ma'aikacin kamfani ne.

=== lesson-01_scene-04.txt ===
[ÉCRAN : trois mots en grand : Ku tsaya. Ku kashe. Ku tabbatar.]
To, me za ku yi?

Na farko, ku tsaya ku yi tunani. Kada ku aika komai a lokacin kiran.

Na biyu, ku kashe wayar.

Na uku, ku kira lambar hukuma ta kamfanin wayarku da kanku. Ba lambar da mai kiran ya ba ku ba.

Idan wani ya ce shi ɗan uwanku ne, ku kira shi a tsohuwar lambarsa da kuka sani.

=== lesson-01_scene-05.txt ===
[ÉCRAN : illustration d'un marché, un commerçant au téléphone]
Ga labarin Malam Sani. Yana sayar da kayan sawa a kasuwar Katako, a Yamai.

Wata rana da safe, wayarsa ta yi ƙara. Wani mutum ya ce: « Barka da safiya, Malam Sani. Ni ma'aikacin kamfanin waya ne. An tura muku sefa dubu hamsin da kuskure. Ku mayar da su yanzu, ko kuma za a rufe layinku yau. »

Malam Sani ya ji tsoro kaɗan. Amma ya tuna: wannan gaggawa ce. Alama ta farko ke nan.

Ya ce: « Na gode. Zan duba da kaina. »

Ya kashe wayar. Ya duba asusunsa. Bai ga wani kuɗi da ya shigo ba.

Sai ya kira lambar hukuma ta kamfanin wayarsa. Suka ce masa: « Ba mu kira ku ba. Wannan zamba ce. »

Malam Sani bai yi asarar ko sisi ba.

=== lesson-01_scene-06.txt ===
[ÉCRAN : un SMS sur l'écran d'un téléphone, puis le doigt qui le supprime]
Ga wani misali kuma. Hajiya Fati tana sayar da abinci a gefen hanya.

Wata rana ta samu saƙon tes: « Barka! Kun ci kyautar sefa dubu ɗari biyar. Domin ku karɓi kyautarku, ku aika sefa dubu biyar zuwa wannan lambar. »

Hajiya Fati ta yi murmushi. Ba ta shiga wata gasa ba. Ta gane alama ta biyu: kyauta da ba ta nema ba. Kuma suna so ta fara aika kuɗi.

Ba ta amsa ba. Ba ta aika komai ba. Ta goge saƙon, kuma ta gaya wa 'yan uwanta, don su ma su yi hankali.

Ku tuna: kyauta ta gaskiya ba ta buƙatar ku biya kuɗi kafin ku karɓe ta.

=== lesson-01_scene-07.txt ===
[ÉCRAN : récap des trois alamomi + bouton « Tambayoyi »]
Ku tuna alamomi ukun: gaggawa, kyauta da ba ku nema ba, da neman lambar sirri.

Idan kun ga ɗaya daga cikinsu: ku tsaya, ku kashe, ku tabbatar.

Kuma ku gaya wa iyalinku da abokanku abin da kuka koya yau. Sanin wannan zai kare su ma.

Yanzu, ku amsa tambayoyin da ke ƙasa. Sai mun haɗu a darasi na gaba.
```

Notes de prononciation pour cette leçon :

| Écrit | À tester / alternative si mal lu |
|---|---|
| pin ɗinku | « pin ɗinku » ; sinon « lambar sirrinku » seule |
| sefa | lecture de « FCFA » à l'oral ; ⚠ confirmer l'usage local (« sefa » / « jaka ») |
| Katako, Yamai | écouter ; Yamai = Niamey en haoussa |
| sefa dubu ɗari biyar | 500 000 FCFA ; ⚠ faire valider le composé |
| sefa dubu biyar, dubu hamsin | 5 000 et 50 000 FCFA ; écouter que les deux ne se confondent pas |
| Hajiya, Malam | titres de respect ; vérifier l'accent tonique |
| saƙon tes | « SMS » ; ⚠ confirmer l'usage local |

Fichiers produits : `zamba-waya/lesson-01_scene-01.wav` … `lesson-01_scene-07.wav` (voix `nadia`, `language: "ha"`, `format: "wav"`), assemblés au montage.

---

## 7. Check-list de production, du script à l'app

| # | Étape | Qui | Fait |
|---|---|---|---|
| 1 | Plan du module + catalogue + corps de leçons générés (prompt §5) | Rédacteur / IA | ☐ |
| 2 | Relecture native du **texte** (check-list §2), corrections reportées dans le JSON **et** le script | Relecteur natif | ☐ |
| 3 | Chiffres et faits sourcés ; numéros officiels et règles d'opérateurs vérifiés ; `[À VÉRIFIER]` tous levés | Rédacteur | ☐ |
| 4 | Script découpé en `lesson-NN_scene-MM.txt` (< 2 000 caractères, viser ~1 500), indications `[ÉCRAN]` retirées ; `NAMU_API_KEY` (permission `speech`) dans `.env.local` (ignoré par git) ou le shell, jamais dans un fichier commité | Producteur | ☐ |
| 5 | Génération via l'API Namu AI (`voice: nadia`, `language: ha`, `format: wav`), une requête par scène (boucle §4.6) ; durée relevée dans `X-Audio-Seconds` ; **écoute complète** ; régénération des scènes mal prononcées | Producteur + relecteur | ☐ |
| 6 | Fichiers `lesson-NN_scene-MM.wav` (24 kHz mono 16 bits) rangés par module ; quota mensuel vérifié | Producteur | ☐ |
| 7 | Montage : assemblage des scènes dans l'ordre, silences entre scènes, visuels indiqués entre crochets, sous-titres haoussa conseillés, volume ≈ −14 LUFS | Monteur | ☐ |
| 8 | Mise en ligne YouTube en **non répertorié**, titre et description en haoussa | Producteur | ☐ |
| 9 | URL `https://www.youtube.com/embed/<ID>` copiée dans `video.ha` du corps de leçon | Rédacteur | ☐ |
| 10 | Validation JSON (§3.4) : parseur OK, `answer` ∈ keys, paragraphes ≤ 60 mots | Rédacteur | ☐ |
| 11 | Insertion en base **via le CMS de la web app** ou une migration / un script dans le repo web `karatou-academy-app` | Dev web | ☐ |
| 12 | Test sur Android d'entrée de gamme : leçon en haoussa, vidéo, quiz, mode hors ligne après téléchargement | QA | ☐ |
| 13 | Relecture native **dans l'app** (rendu des cartes, coupures, accents) puis publication | Relecteur natif | ☐ |

Règles fermes :

- **Jamais de modification du schéma Supabase depuis le repo mobile.** Les migrations vivent dans `karatou-academy-app/supabase/migrations`. Ce repo-ci ne fait que lire.
- Jamais de clé `service_role` dans un script partagé ou un document.
- Jamais de `NAMU_API_KEY` dans l'app, dans une variable `EXPO_PUBLIC_*` ni dans un fichier commité : la synthèse vocale se fait en production de contenu, pas sur le téléphone de l'apprenant.
- La voix Nadia (personne réelle, avec consentement) n'est ni clonée ni réutilisée dans un autre outil.
- Le haoussa n'est publié qu'après la relecture native (étapes 2 et 13), conformément à la fiche de lancement.
