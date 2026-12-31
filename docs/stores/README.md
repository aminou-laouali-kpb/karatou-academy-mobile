# Publication sur les stores

Réponses prêtes à recopier dans App Store Connect et dans la Play Console. Rien n'y a encore été saisi.

Mis à jour le 31 décembre 2026 d'après le code et la nouvelle politique de confidentialité. Ces
fichiers remplacent les brouillons du 6 décembre (PR 15 de ce dépôt), devenus faux sur plusieurs points.

**[À FAIRE]** : action dans une console. **[À DÉCIDER]** : choix d'Aminou.

| Fichier | Contenu |
|---|---|
| [checklist-publication.md](checklist-publication.md) | Ce qui reste avant la publication, dans l'ordre |
| [fiche-app-store.md](fiche-app-store.md) | Textes App Store en français et en anglais, âge, captures |
| [fiche-google-play.md](fiche-google-play.md) | Textes Google Play en français et en anglais, public cible, captures |
| [apple-app-privacy.md](apple-app-privacy.md) | Réponses au questionnaire « App Privacy » |
| [google-data-safety.md](google-data-safety.md) | Réponses au formulaire « Sécurité des données » |

## [À DÉCIDER] Le mode Kids dans la première version

Trois cours visent les enfants et les jeunes : 8-11 ans, 12-18 ans et 13-18 ans. Déclarer
« 13 ans et plus » avec le cours des 8-11 ans serait faux, et Google peut retirer une app pour une
[fausse déclaration de public](https://support.google.com/googleplay/android-developer/answer/9893335?hl=en).

| Choix | Ce qu'il demande |
|---|---|
| **Sortir le mode Kids de la première version** (conseillé) | Masquer le choix « Un enfant », le réglage et les cours pour enfants. Déclarer 13 ans et plus. Rien ne change en base. |
| Le garder | Déclarer 6-8, 9-12 et les tranches plus âgées, et suivre la règle « Familles » : écran d'âge neutre (date de naissance), aucune collecte par PostHog ou Sentry chez un enfant. L'examen de Google est plus strict. |

Pourquoi ce conseil : chaque cours pour enfants n'a qu'une leçon publiée. On le rallume quand ils sont complets.

## Ce que fait l'app (base des formulaires)

- **Compte** : e-mail et mot de passe. Google et Apple sont prêts dans le code, mais éteints dans Supabase.
- **Inscription** : nom, e-mail, pays, genre facultatif. En mode Kids, la date de l'accord du parent.
- **Apprentissage** : réponses aux exercices, durée, XP, séries, badges, révisions, certificats, but,
  niveau, heure du rappel, fuseau horaire.
- **Reste sur le téléphone** : ce que l'apprenant écrit pour les questions de réflexion.
- **Notifications** : un jeton Expo, le type de téléphone et la langue, liés au compte. Les annonces de
  nouveaux cours se coupent dans Profil > Rappels. Le rappel quotidien est local.
- **Parrainage** : un lien entre deux comptes.
- **Code de bourse** : l'organisation voit le nom, l'e-mail, la progression, les résultats et les
  certificats. L'écran le dit avant de valider.
- **Visible des autres** : la ligue (prénom, initiale, pays, photo éventuelle, XP), que l'on peut
  quitter, et la page de vérification d'un certificat.
- **PostHog (Union européenne)** : ce qui est utilisé, avec un identifiant aléatoire sans lien avec le
  compte, et une zone approximative déduite de l'adresse IP. Coupé en mode Kids.
- **Sentry** : plantages et performance, sans nom ni e-mail. Reste actif en mode Kids.
- **YouTube** : le lecteur ne se charge que lorsqu'on ouvre une vidéo.
- **Absent** : publicité, achat, position GPS, caméra, photos, micro, contacts.
- **Suppression du compte** : Profil > « Supprimer mon compte », ou `https://verify.karatou.academy/delete-account`.

PostHog et Sentry ne reçoivent rien tant que leurs clés ne sont pas dans la compilation. Les déclarer
quand même : elles doivent y être avant la publication.
