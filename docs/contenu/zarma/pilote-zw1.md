# Leçon pilote en zarma : « Reconnaître un appel frauduleux »

Première leçon de Karatou Academy en zarma : la leçon 1 du module « Se protéger des
arnaques par téléphone » (`zamba-waya`, leçon `zw1`), traduite en zarma et lue par une
voix Namu AI.

> **État : premier jet, pas encore relu par un locuteur natif.** Le texte zarma a été
> écrit par une IA à partir de la version française. Avant de le montrer à un public
> zarmaphone, fais-le relire : la colonne « Correction » ci-dessous est faite pour ça.

## Où est quoi

| Élément | Emplacement |
| --- | --- |
| Texte zarma de la leçon | `content/pilots/zarma/zw1.dje.json` (embarqué dans l'app) |
| Mots du lecteur en zarma (Continuer, Vérifier…) | `src/i18n/locales/dje.json`, sections `lesson` et `zarmaPilot` |
| Écran de la leçon | `app/pilot/zarma.tsx` |
| Carte dans l'onglet Apprendre | visible seulement quand l'app est en zarma (Réglages → Langue → Zarma) |
| Voix | API Namu AI, voix `mouhamad`, langue `dje` ; fichiers dans le bucket `lesson-audio`, sous `dje/` |

La base n'accepte que le français, l'anglais et le haoussa. Le pilote ne touche donc
pas à la base : le texte est dans l'app, rien n'est envoyé au serveur, et finir la
leçon ne donne ni XP ni progression. L'écran de fin le dit.

## Ce qui a été vérifié, et ce qui ne l'a pas été

- La leçon se joue dans le lecteur : 18 étapes, 4 questions, sans vidéo.
- Les 26 enregistrements font 3 min 40 au total. Deux d'entre eux ont été relus par la
  reconnaissance vocale de Namu : le texte entendu correspond au texte écrit.
- Les montants sont dits à la manière du Niger : « 500 000 FCFA » est lu
  « dala zambar zangu ».
- **Non vérifié** : la justesse du zarma (vocabulaire, grammaire, orthographe) et le
  naturel de la voix à l'oreille d'un zarmaphone.

## Refaire ou mettre en ligne la voix

Les commandes se lancent à la racine du repo. `NAMU_API_KEY` est dans `.env.local`.
L'audio rendu est décompté du forfait Namu du mois (230 s pour cette leçon).

```bash
# Estimation, sans rien envoyer
node --env-file=.env.local node_modules/.bin/tsx scripts/lesson-audio/generate.ts --lang dje

# Enregistrer dans un dossier pour écouter
node --env-file=.env.local node_modules/.bin/tsx scripts/lesson-audio/generate.ts --lang dje --out docs/contenu/zarma/audio

# Mettre en ligne ce qu'on vient d'écouter (demande SUPABASE_SERVICE_ROLE_KEY dans le terminal)
node --env-file=.env.local node_modules/.bin/tsx scripts/lesson-audio/generate.ts --lang dje --write --from docs/contenu/zarma/audio
```

Après une correction du texte, relance les deux dernières commandes : seuls les blocs
dont le texte a changé sont refaits. `NAMU_VOICE=zarma-woman-1` (par exemple) change de
voix ; les voix zarma de Namu sont `mouhamad`, `zarma-woman-1` à `-3` et `zarma-man-1`
à `-4`.

## Texte à relire

| Passage | Français | Zarma (premier jet) | Correction |
| --- | --- | --- | --- |
| Titre | Reconnaître les signes d'un appel frauduleux | Zamba ceyaŋ alaamey | |
| Objectif | À la fin de cette leçon, vous saurez reconnaître trois signes d'un appel ou d'un message frauduleux, avant d'envoyer de l'argent ou de donner votre code secret. | Cawyaŋo wo bananta, ni ga hin ka bay alaama hinza kaŋ ga cabe kaŋ ceyaŋ wala mesaj fo zamba no, za ni mana nooru samba wala ni mana ni gundu lambaa ci. | |
| Partie 1, titre | Les arnaqueurs veulent votre argent | Zambantey ga ba ni nooro | |
| Partie 1, texte | Les arnaqueurs vous appellent ou vous envoient des messages. Ils peuvent se présenter comme des employés de la compagnie de téléphone, de la banque, ou même comme des membres de votre famille.<br><br>Leur but est toujours le même : vous faire envoyer de l'argent, ou vous faire dire votre code secret. Une fois qu'ils ont votre code secret, ils peuvent vider votre compte. | Zambantey ga ni ce telefon ra, wala i ga mesaj samba ni se. I ga hin ka ne i ga goy telefon kompaɲo se, wala banko se. I ga hin ka ne mo kaŋ ni dumi fo no.<br><br>I muraado ga ti afolloŋ waati kulu: ni ma nooru samba i se, wala ni ma ni gundu lambaa ci i se. Da i du ni gundu lambaa, i ga hin ka ni konto nooro kulu sambu. | |
| Partie 2, titre | Trois signes dangereux | Alaama laalo hinza | |
| Partie 2, texte | Premier signe : l'urgence. Ils disent « Faites vite, tout de suite ! » pour que vous n'ayez pas le temps de réfléchir.<br><br>Deuxième signe : un cadeau que vous n'avez pas demandé. « Vous avez gagné 500 000 FCFA ! » Mais il faut d'abord envoyer de l'argent pour le recevoir.<br><br>Troisième signe : ils demandent votre code secret. Ne le dites jamais à personne, même à quelqu'un qui dit travailler pour une compagnie. | Alaama sintina: cahãyaŋ. I ga ne: « Waasu, sohõ-sohõ! » hala ni ma si du waati ka miila.<br><br>Alaama hinkanta: nooyaŋ kaŋ ni mana ŋwaaray. « Ni du 500 000 FCFA! » Amma i ga ne ni ma nooru samba jina, za ni mana a ta.<br><br>Alaama hinzanta: i ga ni hã ni gundu lambaa. Ma si a ci boro kulu se abada, baa boro kaŋ ne nga ga goy kompaɲi fo se. | |
| Partie 3, titre | Arrêtez-vous, raccrochez, vérifiez | Kay, telefono daabu, guna | |
| Partie 3, texte | Arrêtez-vous et réfléchissez. N'envoyez rien pendant l'appel.<br><br>Raccrochez. Puis appelez vous-même le numéro officiel de votre compagnie de téléphone, pas le numéro que l'appelant vous a donné.<br><br>Si quelqu'un dit être un membre de votre famille, appelez-le sur l'ancien numéro que vous connaissez, ou demandez à quelqu'un d'autre de la famille. | Kay ka miila. Ma si hay kulu samba ceyaŋo waate.<br><br>Telefono daabu. Woodin banda, ni bumbo ma ni telefon kompaɲo lamba cimi-cimo ce, manti lambaa kaŋ bora din na ni no.<br><br>Da boro fo ne nga ya ni dumi fo no, ma a ce lamba zeena kaŋ ni ga bay boŋ, wala ma ni dumi fo hã. | |
| Exemple, title | L'appel reçu par Malam Sani | Ceyaŋo kaŋ Malam Sani du | |
| Exemple, challenge | Malam Sani vend des vêtements au marché Katako, à Niamey. Quelqu'un l'appelle : « Je travaille pour la compagnie de téléphone. On vous a envoyé 50 000 FCFA par erreur. Renvoyez-les tout de suite, sinon votre ligne sera coupée. » Que doit faire Malam Sani ? | Malam Sani ga bankaaray neera Katako habo ra, Ɲamay. Boro fo na a ce ka ne: « Ay ga goy telefon kompaɲo se. I na 50 000 FCFA samba ni se da taali. Ma i yeti sohõ-sohõ, da manti yaadin i ga ni lambaa dumbu. » Ifo no Malam Sani ga hima ka te? | |
| Exemple, solution | Malam Sani n'envoie rien. Il vérifie lui-même son compte sur son téléphone : aucun argent n'est arrivé. Il raccroche, puis appelle le numéro officiel de la compagnie. On lui confirme que c'est une arnaque. | Malam Sani mana hay kulu samba. Nga bumbo na nga konto guna nga telefono ra: nooru kulu mana kaa. A na telefono daabu, gaa a na kompaɲo lamba cimi-cimo ce. I ci a se kaŋ zamba no. | |
| Exemple, impact | Il n'a pas perdu un seul franc. Il a aussi prévenu les autres commerçants du marché. | A mana baa dala fo mursu. A ci habo neerakoy cindey mo se. | |
| Pratique, titre | Préparez votre téléphone aujourd'hui | Ni telefono soola hunkuna | |
| Pratique, consigne 1 | Trouvez le numéro officiel de votre compagnie de téléphone et enregistrez-le dans vos contacts. | Ni telefon kompaɲo lamba cimi-cimo ceeci, ka a jisi ni telefono ra. | |
| Pratique, consigne 2 | Relisez les messages reçus cette semaine : l'un d'eux présente-t-il un des trois signes ? | Mesajey kaŋ ni du habo wo ra, ye ka i caw. I ra afo gonda alaama hinza din ra afo? | |
| Pratique, consigne 3 | Expliquez les trois signes à une personne de votre foyer. | Alaama hinza din feeri ni fu boro fo se. | |
| Pratique, à observer | Si vous avez déjà enregistré le numéro officiel, vous n'aurez pas besoin du numéro donné par l'arnaqueur. | Da lamba cimi-cimo go ni telefono ra, ni si zambanta lambaa ce. | |
| Quiz 1, question | Que cherchent les arnaqueurs, au bout du compte ? | Ifo no zambantey ga ceeci? | |
| Quiz 1, réponse A | Vous donner des conseils gratuits | I ma saaware no ni se yaamo | |
| Quiz 1, réponse B (bonne) | Votre argent ou votre code secret | Ni nooro wala ni gundu lambaa | |
| Quiz 1, réponse C | Réparer votre téléphone | I ma ni telefono hanse | |
| Quiz 1, explication | Quoi qu'ils racontent, leur but est d'obtenir votre argent ou votre code secret. | Hay kulu kaŋ i ci, i muraado ga ti i ma du ni nooro wala ni gundu lambaa. | |
| Quiz 2, question | Un message dit : « Vous avez gagné ! Envoyez 5 000 FCFA pour recevoir votre cadeau. » Quel signe est-ce ? | Mesaj fo ne: « Ni du nooyaŋ! Ma 5 000 FCFA samba hala ni ma a ta. » Alaama woofo no? | |
| Quiz 2, réponse A (bonne) | Un cadeau que vous n'avez pas demandé | Nooyaŋ kaŋ ni mana ŋwaaray | |
| Quiz 2, réponse B | Un vrai message d'une compagnie | Kompaɲi fo mesaj cimi-cimo | |
| Quiz 2, réponse C | Un message d'un proche | Ni dumi fo mesajo | |
| Quiz 2, explication | Vous n'avez participé à aucun concours, et on vous demande de payer avant de recevoir : c'est un signe d'arnaque. | Ni mana hay kulu ŋwaaray, amma i ne ni ma bana jina za ni mana ta: zamba alaama no. | |
| Quiz 3, question | Quelqu'un qui dit travailler pour la compagnie de téléphone vous demande votre code secret. Que faites-vous ? | Boro fo ne nga ga goy telefon kompaɲo se. A na ni hã ni gundu lambaa. Ifo no ni ga te? | |
| Quiz 3, réponse A | Vous le donnez vite pour éviter la coupure de votre ligne | Ni ga a ci a se da waasi, hala i ma si ni lambaa dumbu | |
| Quiz 3, réponse B | Vous le lui envoyez par SMS | Ni ga a samba a se mesaj ra | |
| Quiz 3, réponse C (bonne) | Vous refusez, vous raccrochez et vous appelez le numéro officiel de la compagnie | Ni ga wangu, ni ga telefono daabu, ni ga kompaɲo lamba cimi-cimo ce | |
| Quiz 3, explication | Votre code secret n'appartient qu'à vous. Vérifiez vous-même par le numéro officiel, pas par celui de l'appelant. | Ni gundu lambaa, ni hinne wane no. Ni bumbo ma guna da lamba cimi-cimo, manti da bora kaŋ na ni ce wano. | |
| Quiz 4, question | Quelle technique les arnaqueurs utilisent-ils le plus pour vous empêcher de réfléchir ? | Ifo no zambantey ga te ka bisa, hala ni ma si miila? | |
| Quiz 4, réponse A (bonne) | L'urgence | Cahãyaŋ | |
| Quiz 4, réponse B | La patience | Suuru | |
| Quiz 4, réponse C | Vous demander de les rappeler demain | I ga ne ni ma ye ka i ce suba | |
| Quiz 4, explication | Ils vous pressent d'agir vite. Si on vous presse, arrêtez-vous et réfléchissez. | I ga ni cahãndi hala ni ma goy da waasi. Da boro go ga ni cahãndi, kay ka miila. | |
| Lexique 1, mot | Arnaque | Zamba | |
| Lexique 1, définition | Tromperie pour obtenir l'argent ou les informations de quelqu'un. | Tangari kaŋ boro ga te hala a ma du boro fo nooro wala a gundey. | |
| Lexique 2, mot | Code secret (PIN) | Gundu lamba (PIN) | |
| Lexique 2, définition | Le code qui ouvre votre compte ; vous seul devez le connaître. | Lambaa kaŋ ga ni konto fiti; ni hinne no ga hima ka a bay. | |
| Lexique 3, mot | Numéro officiel | Lamba cimi-cimo | |
| Lexique 3, définition | Le numéro de la compagnie, écrit sur son site ou sa carte. | Kompaɲo lambaa, kaŋ go hantumante a sito wala a karto boŋ. | |
| Lexique 4, mot | Urgence | Cahãyaŋ | |
| Lexique 4, définition | Une pression pour vous faire agir sans réfléchir. | I ga ni cahãndi hala ni ma goy bila nda miila. | |
| Réflexion | Quelqu'un de votre famille ou de vos amis a-t-il déjà reçu ce genre d'appel ? Que lui diriez-vous maintenant ? | Ni dumey wala ni corey ra, boro fo du ceyaŋ wo dumi ce fo, wala? Ifo no ni ga ci a se sohõ? | |

## Mots du lecteur à relire

| Clé | Français | Zarma (premier jet) | Correction |
| --- | --- | --- | --- |
| `lesson.close` | Quitter la leçon | Fatta cawyaŋo ra | |
| `lesson.start` | Commencer | Sintin | |
| `lesson.continue` | Continuer | Koy jina | |
| `lesson.check` | Vérifier | Guna | |
| `lesson.retry` | Réessayer | Ye ka si | |
| `lesson.reveal` | Révéler la solution | Tuyaŋo cabe | |
| `lesson.finish` | Terminer la leçon | Cawyaŋo benandi | |
| `lesson.done` | C'est fait | A ban | |
| `lesson.quitTitle` | Quitter la leçon ? | Ni ga fatta cawyaŋo ra? | |
| `lesson.quitBody` | Ta progression dans cette leçon sera perdue. | Haŋ kaŋ ni te cawyaŋo wo ra ga daray. | |
| `lesson.quitConfirm` | Quitter | Fatta | |
| `lesson.quitCancel` | Rester | Goro | |
| `lesson.lessonNumber` | Leçon {{number}} | Cawyaŋ {{number}} | |
| `lesson.minutes` | ≈ {{count}} min | ≈ minti {{count}} | |
| `lesson.objective` | Objectif | Muraadu | |
| `lesson.challenge` | Le défi | Hãayaŋo | |
| `lesson.thinkFirst` | Comment t'y prendrais-tu ? Réfléchis, puis révèle la solution. | Mate no ni ga te? Miila jina, gaa tuyaŋo cabe. | |
| `lesson.solution` | La solution | Tuyaŋo | |
| `lesson.impact` | Le résultat | Bananta | |
| `lesson.practice` | À toi de jouer | Ni goyo | |
| `lesson.observation` | Ce qu'il faut observer | Haŋ kaŋ ni ga hima ka guna | |
| `lesson.reflection` | Réflexion | Miilayaŋ | |
| `lesson.reflectionPlaceholder` | Écris ta réponse… | Ni tuyaŋo hantum… | |
| `lesson.reflectionPrivate` | Ta réponse reste sur ton téléphone. | Ni tuyaŋo ga goro ni telefono ra. | |
| `lesson.recap` | À retenir | Ma si dinya | |
| `lesson.question` | Question | Hãayaŋ | |
| `lesson.againBadge` | Question revue | Hãayaŋ kaŋ ye ka kaa | |
| `lesson.correctTitle` | Bien joué ! | A boori! | |
| `lesson.incorrectTitle` | Pas tout à fait | Manti yaadin no | |
| `lesson.revealedTitle` | La bonne réponse : {{answer}} | Tuyaŋ cimo: {{answer}} | |
| `lesson.revealedLater` | On reverra cette question à la fin de la leçon. | Iri ga ye ka hãayaŋo wo guna cawyaŋo bananta. | |
| `lesson.xpGain` | +{{count}} XP | +{{count}} XP | |
| `lesson.trueFalsePrompt` | Vrai ou faux ? | Cimi no wala tangari no? | |
| `lesson.true` | Vrai | Cimi | |
| `lesson.false` | Faux | Tangari | |
| `lesson.matchPrompt` | Associe chaque terme à sa définition. | Sanni kulu margu nda nga feeriyaŋo. | |
| `lesson.matchHint` | Touche un terme, puis la définition qui lui correspond. | Sanni fo kar, gaa a feeriyaŋo kar. | |
| `lesson.terms` | Termes | Sanney | |
| `lesson.definitions` | Définitions | Feeriyaŋey | |
| `lesson.correctAnswer` | La bonne réponse | Tuyaŋ cimo | |
| `lesson.revealedShownTitle` | Voici la bonne réponse | Tuyaŋ cimo neeya | |
| `lesson.listen.start` | Écouter | Hangan | |
| `lesson.listen.on` | Écoute en cours | Hanganyaŋ go ga te | |
| `lesson.listen.stop` | Arrêter l'écoute | Hanganyaŋo kayandi | |
| `zarmaPilot.badge` | Pilote | Siyaŋ | |
| `zarmaPilot.title` | Première leçon en zarma | Zarma cawyaŋ sintina | |
| `zarmaPilot.body` | Reconnaître un appel frauduleux, lue par une voix Namu AI. Première version : dis-nous ce qu’il faut corriger. | Zamba ceyaŋ alaamey. Namu AI jinde no ga a caw. Sintinay no: ci iri se haŋ kaŋ iri ga hima ka hanse. | |
| `zarmaPilot.cta` | Ouvrir la leçon | Cawyaŋo fiti | |
| `zarmaPilot.doneTitle` | Leçon terminée ! | Cawyaŋo ban! | |
| `zarmaPilot.doneBody` | C’est une leçon pilote : elle ne compte pas encore dans ta progression ni dans tes XP. | Siyaŋ cawyaŋ no: a si lasaabu jina ni jina-koyyaŋo ra, a si lasaabu ni XP ra mo. | |
| `zarmaPilot.back` | Retour aux cours | Ye cawyaŋey do | |

## Accueil, démarrage et messages du lecteur à relire

Ajoutés le 22/12/2026 pour que l'accueil et les questions de départ s'affichent en zarma.
**Premier jet écrit par une IA, pas relu par un locuteur natif.** Les textes absents de
`dje.json` retombent en français.

| Clé | Français | Zarma (premier jet) | Correction |
| --- | --- | --- | --- |
| `common.continue` | Continuer | Koy jina | |
| `common.check` | Vérifier | Guna | |
| `common.retry` | Réessayer | Ye ka si | |
| `common.cancel` | Annuler | Naŋ | |
| `common.close` | Fermer | Daabu | |
| `common.loading` | Chargement… | Batu kayna… | |
| `common.error` | Une erreur est survenue. | Taali fo te. | |
| `common.offline` | Tu es hors ligne. | Interneti si no. | |
| `common.empty` | Rien à afficher pour l'instant. | Hay kulu si no jina. | |
| `common.back` | Retour | Ye banda | |
| `common.save` | Enregistrer | Jisi | |
| `common.saved` | Enregistré | A jisi | |
| `common.optional` | facultatif | da ni ba | |
| `common.or` | ou | wala | |
| `common.stepOf` | Étape {{current}} sur {{total}} | {{current}} / {{total}} | |
| `common.offlineCached` | Hors ligne : contenu enregistré sur le téléphone. | Interneti si no: haŋ kaŋ go telefono ra no. | |
| `common.offlineEmpty` | Hors ligne. Connecte-toi une première fois pour charger le contenu. | Interneti si no. Interneti fiti sintina hala cawyaŋey ma kaa. | |
| `language.label` | Langue | Ciine | |
| `language.beta` | Bêta | Siyaŋ | |
| `language.betaNotice` | Le zarma est en bêta : l'interface est en cours de traduction. Une leçon pilote est en zarma, les autres cours restent en français. | Zarma go siyaŋ ra: iri go ga a berandi. Cawyaŋ folloŋ go zarma ra, cindey go fransi ra. | |
| `language.poweredBy` | Hausa et zarma en partenariat avec Namu AI | Hausa nda zarma: iri ga goy nda Namu AI | |
| `welcome.title` | Karatou Academy | Karatou Academy | |
| `welcome.promise` | 10 minutes par jour pour maîtriser l'IA et le numérique, dans ta langue, même hors connexion. | Zaari kulu minti 10 hala ni ma AI nda telefon goyey bay, ni ciine ra, baa bila nda interneti. | |
| `welcome.start` | Commencer | Sintin | |
| `welcome.haveAccount` | J'ai déjà un compte | Ay gonda konto za doŋ | |
| `onboarding.language.title` | Dans quelle langue veux-tu apprendre ? | Ciine woofo ra no ni ga ba ka caw? | |
| `onboarding.language.hint` | Tu pourras changer à tout moment. | Ni ga hin ka a barmay waati kulu. | |
| `onboarding.learner.title` | Qui va apprendre ? | May no ga caw? | |
| `onboarding.learner.hint` | Karatou s'adapte à la personne qui apprend. | Karatou ga hanse boro kaŋ ga caw din se. | |
| `onboarding.learner.self` | Moi | Ay | |
| `onboarding.learner.selfHint` | Je suis un adulte ou un jeune de plus de 18 ans. | Ay ya boro beeri no, ay bisa jiiri 18. | |
| `onboarding.learner.child` | Un enfant | Zanka | |
| `onboarding.learner.childHint` | Mode Kids : pas de ligue ni de classement, pas de parrainage. | Zankey fonda: liig si no, corey ceyaŋ si no. | |
| `onboarding.goal.title` | Pourquoi veux-tu apprendre ? | Ifo se no ni ga ba ka caw? | |
| `onboarding.goal.career` | Trouver un emploi ou évoluer | Ay ma du goy wala ay ma koy jina | |
| `onboarding.goal.studies` | Réussir mes études | Ay ma te boori lakkol ra | |
| `onboarding.goal.business` | Développer mon activité | Ay ma ay day-neera tonton | |
| `onboarding.goal.daily` | M'en servir au quotidien | Zaari kulu goyey se | |
| `onboarding.goal.curiosity` | Par curiosité | Ay ga ba ka bay hinne | |
| `onboarding.level.title` | Où en es-tu avec l'IA et le numérique ? | Man no ni go AI nda telefon goyey ra? | |
| `onboarding.level.beginner` | Je débute | Ay go ga sintin | |
| `onboarding.level.beginnerHint` | Je n'ai jamais utilisé d'outil d'IA. | Ay mana goy nda AI baa ce fo. | |
| `onboarding.level.basics` | J'ai quelques bases | Ay ga bay kayna | |
| `onboarding.level.basicsHint` | J'ai déjà essayé ChatGPT ou un outil similaire. | Ay jin ka ChatGPT wala a cine si. | |
| `onboarding.level.confident` | Je suis à l'aise | Ay ga a waani | |
| `onboarding.level.confidentHint` | Je m'en sers souvent et je veux aller plus loin. | Ay ga goy nda a waati kulu, ay ga ba ka koy jina. | |
| `onboarding.moment.title` | Quand préfères-tu apprendre ? | Waati woofo no ni ga ba ka caw? | |
| `onboarding.moment.morning` | Le matin | Susubay | |
| `onboarding.moment.midday` | À midi | Zaari bindi | |
| `onboarding.moment.evening` | Le soir | Wiciri kambu | |
| `onboarding.moment.night` | La nuit | Cino ra | |
| `onboarding.dailyGoal.title` | Quel est ton objectif quotidien ? | Zaari kulu, marje no ni ga ba ka caw? | |
| `onboarding.dailyGoal.hint` | Tu pourras le modifier dans les paramètres. | Ni ga hin ka a barmay hanseyaŋey ra. | |
| `onboarding.dailyGoal.light` | Léger | Kayna | |
| `onboarding.dailyGoal.regular` | Régulier | Bindi | |
| `onboarding.dailyGoal.intense` | Intense | Gaabi | |
| `onboarding.dailyGoal.detail` | {{minutes}} min par jour · {{xp}} XP | Zaari kulu minti {{minutes}} · {{xp}} XP | |
| `onboarding.reminder.title` | On te rappelle d'apprendre ? | Iri ma ni fongandi ni ma caw? | |
| `onboarding.reminder.hint` | Un petit rappel par jour aide à garder le rythme. | Zaari kulu fongandiyaŋ kayna ga ni gaa. | |
| `onboarding.reminder.none` | Pas de rappel | Fongandiyaŋ si no | |
| `onboarding.reminder.at` | À {{time}} | {{time}} | |
| `onboarding.plan.eyebrow` | Ton plan d'apprentissage | Ni cawyaŋ fonda | |
| `onboarding.plan.title` | Tout est prêt pour toi | Hay kulu soola ni se | |
| `onboarding.plan.daily` | {{minutes}} minutes par jour | Zaari kulu minti {{minutes}} | |
| `onboarding.plan.dailyHint` | Objectif {{goal}} : {{xp}} XP | Muraadu {{goal}}: {{xp}} XP | |
| `onboarding.plan.reminder` | Rappel à {{time}} | Fongandiyaŋ: {{time}} | |
| `onboarding.plan.noReminder` | Sans rappel | Fongandiyaŋ si no | |
| `onboarding.plan.start` | Commencer par les bases | Sintin nda cawyaŋ sintinay | |
| `onboarding.plan.startHint` | Les premières leçons s'adaptent à ton niveau. | Cawyaŋ sintinay ga saba nda ni bayraa. | |
| `onboarding.plan.offline` | Leçons disponibles hors connexion | Cawyaŋey ga te baa bila nda interneti | |
| `onboarding.plan.cta` | Créer mon compte | Ay konto te | |
| `tabs.home` | Accueil | Fu | |
| `tabs.learn` | Apprendre | Caw | |
| `lesson.progress` | Étape {{current}} sur {{total}} | {{current}} / {{total}} | |
| `lesson.video` | Vidéo de la leçon | Cawyaŋo video | |
| `lesson.bodyLangNotice` | Cette leçon n'existe pas encore en {{language}} : elle s'affiche en {{shown}}. | Cawyaŋo wo si no {{language}} ra jina: a go {{shown}} ra. | |
| `lesson.loading` | Chargement de la leçon | Cawyaŋo go ga kaa | |
| `lesson.errorTitle` | Impossible de charger la leçon | Cawyaŋo mana fiti | |
| `lesson.errorBody` | Vérifie ta connexion, puis réessaie. | Ni interneti guna, gaa ni ma ye ka si. | |
| `lesson.offlineTitle` | Leçon non disponible hors ligne | Cawyaŋo si no bila nda interneti | |
| `lesson.offlineBody` | Ouvre cette leçon une première fois avec une connexion : elle restera ensuite disponible. | Cawyaŋo fiti sintina nda interneti: woodin banda a ga goro ni telefono ra. | |
| `lesson.emptyTitle` | Cette leçon arrive bientôt sur mobile | Cawyaŋo wo ga kaa telefono ra da waasi | |
| `lesson.emptyBody` | Son contenu n'est pas encore dans l'app. Tu peux la suivre sur course.karatou.academy. | A mana furo telefono ra jina. Ni ga hin ka a caw course.karatou.academy ra. | |
| `lesson.multiHint` | Plusieurs réponses possibles : coche toutes les bonnes. | Tuyaŋ boobo ga hin ka te: cimi-cimey kulu kar. | |
| `lesson.fillHint` | Touche un mot pour le placer dans le premier trou libre. Touche un trou pour le vider. | Sanni fo kar hala a ma furo funa ra. Funa kar hala ni ma sanno kaa. | |
| `lesson.wordBank` | Mots | Sanney | |
| `lesson.blankEmpty` | Trou {{number}}, vide | Funa {{number}}, koonu | |
| `lesson.blankFilled` | Trou {{number}} : {{word}}. Touche pour retirer le mot. | Funa {{number}}: {{word}}. Kar ka sanno kaa. | |
| `lesson.wordUsed` | {{word}}, déjà placé | {{word}}, a furo za doŋ | |
| `lesson.orderHint` | Utilise les flèches pour ranger les éléments dans le bon ordre. | Birawey kar hala hayey ma dake care gaa kaŋ ga hima. | |
| `lesson.moveUp` | Monter « {{item}} » | « {{item}} » ziji beene | |
| `lesson.moveDown` | Descendre « {{item}} » | « {{item}} » zumandi ganda | |
| `lesson.orderPosition` | Position {{number}} : {{item}} | {{number}}: {{item}} | |
| `lesson.termLinked` | {{term}}, paire {{number}}. Touche pour défaire. | {{term}}, {{number}}. Kar ka fay. | |
| `lesson.definitionLinked` | {{definition}}, associée à {{term}} | {{definition}}, {{term}} wane | |
| `lesson.definitionsFor` | Définitions · pour « {{term}} » | Feeriyaŋey · {{term}} | |
| `lesson.listen.noVoice` | Ton téléphone n'a pas de voix en {{language}}. Tu peux en ajouter une dans les réglages « Synthèse vocale » du téléphone. | Ni telefono sinda {{language}} jinde. Ni ga hin ka a tonton telefono hanseyaŋey ra. | |
| `lesson.openIn` | Ouvrir en {{language}} | Fiti {{language}} ra | |
| `lesson.listen.hint` | Lit l'étape à voix haute, puis les suivantes, avec la voix du téléphone. Aucune donnée utilisée. | Telefono jinde ga haya caw, gaa cindey. A si data ŋwa. | |
| `lesson.listen.hintRecorded` | Lit l'étape à voix haute, puis les suivantes. Utilise des données : environ 250 Ko par minute. | Jinde ga haya caw, gaa cindey. A ga data ŋwa: minti fo kulu 250 Ko cine. | |
| `lesson.listen.failed` | L'audio n'a pas pu être lu. Vérifie ta connexion, puis réessaie. | Jindo mana hin ka caw. Ni interneti guna, gaa ni ma ye ka si. | |
| `tabs.league` | Ligue | Liig | |
| `tabs.profile` | Profil | Ay boŋ | |
| `home.greeting` | Bonjour {{name}} 👋 | Fofo {{name}} 👋 | |
| `home.greetingNoName` | Bonjour 👋 | Fofo 👋 | |
| `home.continue` | Continuer | Koy jina | |
| `home.startTitle` | Commence ta première leçon | Ni cawyaŋ sintina sintin | |
| `home.continueTitle` | Reprends là où tu en étais | Ye naŋ kaŋ ni kay | |
| `home.lessonOf` | Leçon {{current}} sur {{total}} | Cawyaŋ {{current}} / {{total}} | |
| `home.allDone` | Tu as terminé tous les modules. Bravo ! | Ni na cawyaŋey kulu benandi. A boori! | |
| `home.explore` | Explorer le catalogue | Cawyaŋey kulu guna | |
| `home.streakAtRisk_one` | Ta série de {{count}} jour est en danger : fais une leçon aujourd'hui pour la garder. | Ni zaari {{count}} toŋo ga ba ka daray: cawyaŋ fo te hunkuna. | |
| `home.streakAtRisk_other` | Ta série de {{count}} jours est en danger : fais une leçon aujourd'hui pour la garder. | Ni zaari {{count}} toŋo ga ba ka daray: cawyaŋ fo te hunkuna. | |
| `home.streakLabel_one` | Série : {{count}} jour. Voir ma série | Zaari {{count}} toŋo. Ay ma a guna | |
| `home.streakLabel_other` | Série : {{count}} jours. Voir ma série | Zaari {{count}} toŋo. Ay ma a guna | |
| `home.xpLabel` | {{xp}} XP, niveau {{level}}. Voir mon profil | {{xp}} XP, dabari {{level}}. Ay ma ay boŋ guna | |
| `home.badgesLabel` | Badges : {{earned}} sur {{total}}. Voir mes badges | Alaama {{earned}} / {{total}}. Ay ma i guna | |
| `home.today` | Aujourd'hui | Hunkuna | |
| `home.questsReward` | 10 XP par quête, +20 XP si tu fais les trois. | XP 10 goy fo kulu se, XP 20 mo da ni na hinza kulu te. | |
| `settings.title` | Paramètres | Hanseyaŋey | |
| `settings.sections.learning` | Apprentissage | Cawyaŋ | |
| `settings.sections.privacy` | Confidentialité | Ni gundey | |
| `settings.sections.data` | Données mobiles | Data | |
| `settings.sections.legal` | Informations légales | Farilley | |
| `settings.goal.title` | Objectif quotidien | Zaari kulu muraadu | |
| `settings.goal.hint` | Combien d'XP veux-tu gagner chaque jour ? Tu peux changer quand tu veux. | XP marje no ni ga ba ka du zaari kulu? Ni ga hin ka a barmay waati kulu. | |
| `settings.goal.offline` | Connecte-toi à Internet pour changer ton objectif. | Interneti fiti hala ni ma muraado barmay. | |
| `settings.goal.save` | Enregistrer | Jisi | |
| `settings.offlineHint` | Connecte-toi à Internet pour changer ce réglage. | Interneti fiti hala ni ma woone barmay. | |
| `common.closeSheet` | Ferme ce panneau | Daabu | |
| `settings.hideFromLeaderboards` | Me masquer des classements | Ay maa tugu liigo ra | |
| `settings.hideFromLeaderboardsHint` | Ton nom et ton XP n'apparaissent plus dans les ligues ni les classements. | Ni maa nda ni XP si bangay liigey ra koyne. | |
| `settings.opensBrowser` | S'ouvre dans le navigateur | A ga fiti interneti ra | |

**Laissés en français exprès** : la connexion, l'inscription, les conditions d'utilisation et
la confidentialité. Une erreur de traduction y tromperait l'apprenant sur ses droits ou sur
son compte : ces textes attendent un traducteur zarmaphone.
