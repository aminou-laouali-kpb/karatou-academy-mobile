#!/usr/bin/env node
/**
 * Génère le SQL qui publie Karatou Kids : la rubrique, ses modules et leurs cours.
 * Données seulement : aucune modification de schéma (règle 1 du CLAUDE.md).
 *
 *   node scripts/kids-catalogue-sql.mjs > kids.sql
 *
 * - Un cours dont la leçon est écrite est publié ; un cours qui n'a qu'un titre reste en
 *   brouillon (invisible), pour ne pas montrer de leçon vide.
 * - Une seule transaction, sans « on conflict » : si une ligne existe déjà, rien n'est écrit.
 *
 * Le SQL est à relire, puis à exécuter par un admin. Tout devient visible sur le web et le mobile.
 */
import { readFileSync } from 'node:fs';

const source = new URL('../docs/contenu/karatou-kids/lecons-pilotes.json', import.meta.url);
const { rubrique, modules, lessons } = JSON.parse(readFileSync(source, 'utf8'));
/** Après les modules pour adultes (1 à 15). */
const FIRST_ORDER = 16;

// Chaîne SQL sûre : dollar-quoting avec une étiquette absente du contenu.
const quote = (text) => {
  let tag = 'kids';
  while (text.includes(`$${tag}$`)) tag += '_';
  return `$${tag}$${text}$${tag}$`;
};
const json = (value) => `${quote(JSON.stringify(value))}::jsonb`;
const id = (value) => {
  if (!/^[a-z0-9-]+$/.test(value)) throw new Error(`Identifiant invalide : ${value}`);
  return `'${value}'`;
};
const insert = (table, row) =>
  `insert into public.${table} (${Object.keys(row).join(', ')})\nvalues (${Object.values(row).join(', ')});`;

const rubriqueId = id('rubrique-kids');
const lines = [
  'begin;',
  insert('karatou_rubriques', {
    id: rubriqueId,
    slug: id(rubrique.slug),
    name: quote(rubrique.name),
    description: quote(rubrique.description ?? ''),
    icon: quote(rubrique.icon),
    color: quote(rubrique.color),
    display_order: 7,
    status: "'published'",
  }),
];

modules.forEach((module, index) => {
  const { fr, en, ha, level, courses } = module;
  const lessonOf = (course) => lessons[`${module.slug}/${course.key}`];
  const minutes = courses.filter(lessonOf).reduce((sum, c) => sum + Number.parseInt(c.duration, 10), 0);
  lines.push(
    insert('karatou_modules', {
      id: id(module.slug),
      rubrique_id: rubriqueId,
      slug: id(module.slug),
      title: quote(fr.title),
      subtitle: quote(fr.subtitle),
      description: quote(fr.description),
      emoji: quote(module.emoji),
      color: quote(module.color ?? rubrique.color),
      duration: quote(`${minutes} min`),
      level: quote(level.fr),
      is_free: true,
      display_order: FIRST_ORDER + index,
      status: "'published'",
      translations: json({ en: { ...en, level: level.en }, ha: { ...ha, level: level.ha } }),
    }),
  );
  courses.forEach((course, position) => {
    const lesson = lessonOf(course);
    lines.push(
      insert('karatou_courses', {
        id: id(course.key),
        module_id: id(module.slug),
        title: quote(course.fr.title),
        duration: quote(course.duration),
        description: quote(course.fr.description),
        display_order: position + 1,
        status: lesson ? "'published'" : "'draft'",
        translations: json({
          en: { ...course.en, duration: course.duration },
          ha: { ...course.ha, duration: course.duration },
        }),
        ...(lesson ? { lesson_content: json(lesson) } : {}),
      }),
    );
  });
});
lines.push('commit;');
console.log(lines.join('\n\n'));
