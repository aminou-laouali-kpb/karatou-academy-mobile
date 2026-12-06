# Étapes interactives rédigées

Contenu de `karatou_courses.interactive_steps` (fiche §6.1 et §6.6), une langue par fichier.

- `pilots.fr.json` : premier jet des 8 leçons pilotes (une par module), **à relire**.
- Le lecteur ajoute lui-même l'intro et la vidéo de `lesson_content` (si absentes) et
  **le quiz de `lesson_content`** juste avant la réflexion et le récap : `karatou_submit_quiz`
  corrige ce quiz par position, donc une étape rédigée ne prend jamais l'identifiant `qN`.
- Une étape invalide est ignorée à la lecture (`parseAuthoredSteps`) ; un test vérifie
  qu'aucune étape pilote n'est ignorée et que chaque leçon a au moins 4 types notés.

Écriture en base (données seulement, aucune migration) :

```bash
node scripts/interactive-steps-sql.mjs content/interactive-steps/pilots.fr.json > pilots.sql
```

Le SQL ne remplace que la langue du fichier et garde les autres. À relire puis exécuter
par un admin. EN et HA : traduire le JSON (HA validé par un locuteur natif), même commande.
