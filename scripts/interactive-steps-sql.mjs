#!/usr/bin/env node
/**
 * Génère le SQL qui écrit des étapes rédigées dans `karatou_courses.interactive_steps`
 * pour UNE langue, sans toucher aux autres langues déjà présentes.
 * Données seulement : aucune modification de schéma (règle 1 du CLAUDE.md).
 *
 *   node scripts/interactive-steps-sql.mjs content/interactive-steps/pilots.fr.json > pilots.sql
 *
 * Le SQL est à relire, puis à exécuter par un admin (éditeur SQL Supabase).
 */
import { readFileSync } from 'node:fs';

const file = process.argv[2];
if (!file) {
  console.error('Usage : node scripts/interactive-steps-sql.mjs <fichier.json>');
  process.exit(1);
}
const { lang, lessons } = JSON.parse(readFileSync(file, 'utf8'));
if (!['fr', 'en', 'ha'].includes(lang)) throw new Error(`Langue inconnue : ${lang}`);

// Chaîne SQL sûre : dollar-quoting avec une étiquette absente du contenu.
const quote = (text) => {
  let tag = 'steps';
  while (text.includes(`$${tag}$`)) tag += '_';
  return `$${tag}$${text}$${tag}$`;
};

const lines = ['begin;'];
for (const { courseId, moduleSlug, steps } of lessons) {
  if (!/^[a-z0-9-]+$/.test(courseId)) throw new Error(`courseId invalide : ${courseId}`);
  lines.push(
    `-- ${moduleSlug} / ${courseId} (${steps.length} étapes)`,
    `update public.karatou_courses`,
    `   set interactive_steps = coalesce(interactive_steps, '{}'::jsonb) || jsonb_build_object('${lang}', ${quote(JSON.stringify(steps))}::jsonb)`,
    ` where id = '${courseId}';`,
  );
}
lines.push('commit;');
console.log(lines.join('\n'));
