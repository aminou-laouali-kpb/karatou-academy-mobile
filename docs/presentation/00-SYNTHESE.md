# Présentation du samedi 19 décembre 2026 : état des lieux et écosystème

Audit fait le 15/12/2026 par 8 agents en lecture seule (code, base Supabase de production, dossiers vidéo), puis vérifié par recoupement. Rien n'a été modifié.

## 1. Verdict

**L'app est démontrable, à trois conditions.**

1. **Démontrer la branche `sprint/s14-wahou`, pas `main`.** `main` s'arrête au sprint 9. Les sprints 10 à 14 ne sont pas fusionnés : parcours, notifications « nouveau cours », parrainage, certificat de parcours, « Quoi de neuf », coût en data des vidéos, partage WhatsApp, « Écouter la leçon » et audio haoussa. Sur cette branche, typecheck, lint et 354 tests passent. Il reste une modification non commitée : `scripts/lesson-audio/generate.ts`.
2. **Faire un build installable (APK preview) et le tester sur un vrai téléphone.** Ni le hors-ligne, ni les vidéos, ni le certificat n'ont été vérifiés sur appareil. Aucune case de `docs/qa/verifications-manuelles.md` n'est cochée.
3. **Utiliser un compte de démo dédié.** L'app écrit dans la base de production. Chaque leçon jouée, chaque XP et chaque code de bourse validé y reste.

## 2. Ce que contient la plateforme

| | Réel |
|---|---|
| Rubriques / modules / cours | 6 / 17 (15 publiés) / 95 |
| Contenu par langue | FR 93 · EN 88 · HA 88 · Zarma 0 |
| Quiz | ~418 questions FR, traduites EN et HA |
| Cours avec vidéo | 55 en FR, 38 en HA, **2 en EN** |
| Vidéos produites (HyperFrames + Claude) | 89 MP4 de ~3 min, 12 à 20 Mo chacune, 7 modules en FR et en HA |
| Voix off haoussa | ~253 fichiers |
| Leçons interactives « type Brilliant » en base | **0** (8 pilotes rédigés en FR dans `content/interactive-steps/`, pas encore poussés) |
| Parcours en base | 8, composés de modules ; 17 éléments sur 46 sont « à créer » |
| Payant | rien : les 17 modules sont gratuits, il n'y a aucun paiement |
| Organisations / bourses | 1 organisation (illimi, 50 sièges) ; 2 codes de bourse en attente |
| Utilisateurs réels | 11 profils, 3 apprenants actifs, 1 certificat mobile |

**Il y a assez de contenu pour captiver la salle.** Il faut juste choisir les bons cours et les montrer dans la bonne langue.

## 3. Qualité des cours

**Points forts.** Le contenu est très ancré au Niger : Maradi, marché Katako, FCFA, adashe, Malam Sani. Chaque leçon a une structure régulière : objectif, sections, exemple, pratique, glossaire, quiz, réflexion. Les vraies traductions EN et HA existent.

**Les meilleurs cours (4 à 4,5 sur 5)**
- gk2 *Trois questions avant de partager* : vidéos FR et HA.
- zw1 et zw3 *Arnaques par téléphone* : vidéo HA.
- is5 *Ce que l'IA change en Afrique* : sources UA, OMS et OIT citées.
- is4 *Méthode RCTF*
- kw3 *Épargne et tontine*
- hw2 *Accents haoussa ɓ ɗ ƙ ƴ*
- ad1 et ad2 *Courrier et PV avec l'IA sans divulguer de données*

**Défauts à connaître**
- **Orthographe haoussa.** 35 cours n'ont aucune lettre crochetée ƙ ɗ ɓ (modules c, cl, is, ag, ad, og). Un lecteur haoussaphone le voit tout de suite. Seuls d, p, zw, gk, hw, kw, wk, nd et nw sont corrects. **Ne pas ouvrir les modules c, cl, is, ag, ad et og en haoussa samedi.**
- **Faux chiffres en base.** On voit « 1240 inscrits, note 4,8 », « 856 », « 623 » sur trois modules. Ils ne correspondent à rien de réel. **Ne pas les citer, et les masquer ou les remettre à zéro.**
- **Modules à cacher.** *productivite-google* : g1 et g2 sont vides. *agriculture-ia* : a2 à a5 sont vides, a1 n'existe qu'en FR. Ces deux modules sont en brouillon, mais leurs cours sont marqués « publiés » : vérifier qu'ils n'apparaissent pas.
- **Vidéos manquantes.** Aucune vidéo EN. Les vidéos FR de zw1 à zw6 ne sont pas branchées. og n'a pas de vidéo HA. d, p, is, ag et ad n'ont pas de vidéo par cours.
- **Divers.** Tutoiement et vouvoiement mélangés selon les modules. Aucun opérateur mobile money nommé dans kw. Le titre HA de hw5 est incohérent.

## 4. Le levier langue

- **Haoussa : réel.** Interface à 100 % avec un test de parité, 88 cours et des voix off.
- **Zarma : rien aujourd'hui.** On peut afficher « Zarma · Bêta » dans le sélecteur de langue d'ici samedi, en 3 à 5 h. L'interface serait partiellement traduite et retomberait sur le français pour le reste. Il faut environ 60 chaînes traduites par un zarmaphone. Plan B, en 1 h : « Zarma, bientôt », non sélectionnable. Le guide interne mentionne une voix zarma chez Namu AI : un court extrait audio zarma ferait une démo forte.
- **Namu AI.** Il n'est mentionné nulle part dans l'app aujourd'hui. Emplacement conseillé : l'écran de choix de langue de l'onboarding, plus une ligne dans les réglages. Formulation conseillée : « Haoussa et Zarma en partenariat avec Namu AI ». Une partie des voix haoussa a été faite avec un clone vocal local et non avec l'API Namu : mieux vaut parler de partenariat que dire que *toutes* les voix viennent de Namu.

## 5. Admin et partenaires : ce qui existe déjà

La vraie web app est **`~/Documents/Karatou test`** (dépôt `kpb-global/karatou-academy-app`). `~/Documents/karatou academy` n'est qu'un échafaudage du sprint 1. Le clone local est en retard sur `origin/main` : faire un `git pull` avant de travailler.

Elle a déjà :
- `/admin` : contenus, studio de leçons, équipe, attestations, newsletter ;
- `/enterprise` : tableau de bord et membres, pour le rôle `enterprise_admin` ;
- `/redeem/:code` pour les bourses.

**L'admin des espaces partenaires doit donc vivre dans cette web app, en étendant `/enterprise` et `/admin`, et pas dans l'app mobile.** Trois raisons : ce sont des usages de bureau, il faut un serveur pour les paiements, et le CLAUDE.md du mobile interdit les clés sensibles dans l'app. Le mobile garde le côté apprenant : saisir un code, voir son espace.

Ce qui manque pour chaque offre :

| Offre | Existe | Manque |
|---|---|---|
| Espaces formation | organisations, membres, `/enterprise`, classement d'organisation | contenus propres à l'espace, import CSV des apprenants, marque |
| Bourses | codes + RPC de validation + écran mobile | lien code → parcours, plafond d'utilisations, sponsor et budget, rapport d'impact |
| Parcours payants, 1er cours gratuit | parcours en base + écran mobile `track/[slug]` | prix, droits d'accès, paiement CinetPay (mobile money) |
| Hybride (salle de 12 postes) | rien | cohortes, séances en ligne ou en salle, présence |
| Parcours d'institution + commission | rien | propriétaire du parcours, taux, registre des ventes |
| Kids | rien dans le code ni dans la base | profils enfant et parent, consentement, mode sans classement ; vidéos sur l'autre ordinateur, voix off à ajouter |

## 6. Les parcours proposés

Un parcours = une suite de cours. Le **1er cours est gratuit** et annonce ce qu'on va apprendre ; la suite est payante, ou accessible avec un code partenaire ou une bourse.

**À partir des cours existants**

| Parcours | Cours (G = gratuit) | État |
|---|---|---|
| **Citoyen numérique** (vitrine) | zw1 (G) → zw2-6 → gk1-5 → hw1-3 → kw1-2 → is1, is6 | presque complet |
| Trouver un emploi | nd1 (G) → nd2-5 → hw3, hw5 | manque CV/LinkedIn, entretien |
| Entrepreneur numérique | wk1 (G) → wk2-5 → kw1-5 → zw1, zw3 → p1, p2 | manque plan d'affaires |
| Agriculteur connecté | nw1 (G) → nw2-5 → kw1, kw3, kw5 → (a1-a5 à finir) | à compléter |
| Assistant administratif IA | is1 (G) → is4 → hw2-3 → ad1-5 → cl3, cl5 → p1, p4 | Word/Excel à écrire |
| Analyste de données | is1 (G) → d1-6 → p1, p5 | Excel, SQL à écrire |
| IA pour tous | is1 (G) → is2-7 → og1-4 | HA à corriger |
| Spécialiste IA | c1 (G) → c2-8 → cl1-6 → ag1-8 | HA à corriger |
| Digital marketer | is1 (G) → wk1-5 → cl1, cl2, cl4 → c3 | 4 cours sur 7 manquent : ne pas le mettre en avant |

**Nouveaux parcours (à produire)**
- **Vibe coding 1, Créer sans coder** (sur téléphone, ~1 h 30) : VC1-1 *Qu'est-ce que le vibe coding ?* (G), décrire son app, première page, corriger en conversant, partager, projet « la page de ma boutique ».
- **Vibe coding 2, Une vraie app avec données** (sur ordinateur, ~3 h) : VC2-1 *Ce que vous allez construire* (G), données, comptes, tests, sécurité, projet pour une coopérative ou une ONG.
- **Vibe coding 3, Livrer, automatiser, vendre** (sur ordinateur, ~3 h) : VC3-1 *De l'app au service payant* (G), mise en ligne, agents (reprend ag), principes du mobile money, devis, projet client.
- **Devenir Vibe monteur** (HyperFrames + Claude, ~3 h) : VM-1 *Introduction au motion graphics* (G), script, storyboard et charte, première composition avec Claude, voix off et sous-titres, rendu léger pour mobile, projet client. Argument fort : les 89 vidéos Karatou ont été faites ainsi.
- **Kids** (perspective) : à partir des vidéos déjà faites, avec voix off FR et HA.

Vibe coding 2 et 3 et Vibe monteur demandent un ordinateur : c'est l'offre idéale pour la salle de 12 postes, en hybride.

## 7. Offre partenaires (pour le deck)

1. **Espace formation** : pour les formateurs et organismes. Leurs apprenants révisent après la formation. Ils voient le suivi, un classement d'organisation et les certificats.
2. **Bourses** : pour Swisscontact, les ONG et les bailleurs. Ils apportent la thématique et le curriculum. Karatou conçoit les cours, les traduit en haoussa, fait les vidéos, distribue les codes et rend un rapport d'impact.
3. **Formation hybride** : modules en ligne avant et après, séances en salle (12 postes), certificat.
4. **Parcours d'institution** : l'institution apporte son expertise et sa marque. Karatou produit, distribue et encaisse, avec une commission (montants à définir).
5. **Kids** : pour l'UNICEF, les écoles et les parents. Vidéos courtes avec voix off FR et HA, cohortes en salle.

Le socle commun à toutes les offres : une seule plateforme web + mobile, FR/EN/HA (et bientôt le zarma), le hors-ligne, l'économie de data et des certificats vérifiables.

## 8. Ce qu'il ne faut pas promettre samedi comme « disponible »

Paiement dans l'app · Kids dans l'app · cours en zarma · exercices manipulables (0 en base, sauf si la partie B les pousse) · espaces partenaires en marque blanche · commissions · vidéos en anglais · haoussa des modules c, cl, is, ag, og. → Tout cela se présente comme **feuille de route**, pas comme acquis.

## 9. Plan en trois parties

| Partie | Où | Fichier |
|---|---|---|
| **A, App mobile** | ici (Claude Code, ce dépôt) | [PARTIE-A-app-mobile.md](PARTIE-A-app-mobile.md) |
| **B, Web admin et base** | dépôt `Karatou test` (n'importe quel outil avec accès au code et à Supabase) | [PARTIE-B-web-admin-base.md](PARTIE-B-web-admin-base.md) |
| **C, Contenu et supports** | outils en ligne (Gamma, Canva, Claude.ai, ElevenLabs…) | [PARTIE-C-contenu-supports.md](PARTIE-C-contenu-supports.md) |

Chaque fichier se suffit à lui-même : on peut le coller tel quel dans un autre outil.

**Points de rendez-vous entre parties**
- B1 → A4 : colonnes de prix sur les parcours. Le contrat est fixé dans la partie B ; A code contre des champs optionnels et n'est donc pas bloqué.
- C2 → B4 : contenu du cours VM-1, au plus tard jeudi.
- C3 → B3 : leçons pilotes relues, au plus tard jeudi.
- C4 → A2 : chaînes zarma, jeudi soir. Sinon, plan B « bientôt ».
- B2 → démo : compte et code de démo, vendredi.

**Déroulé de la démo (10 min)** : voir la partie C, tâche C5.
