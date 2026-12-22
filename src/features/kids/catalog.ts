import type { Catalog, Module, Rubrique } from '@/features/catalog/types';

/** Rubrique des cours pour enfants (`karatou_rubriques.slug`) : c'est elle qui dit qu'un cours est pour eux. */
export const KIDS_RUBRIQUE = 'karatou-kids';

/**
 * Catalogue du mode Kids : seulement les cours de la rubrique Karatou Kids. Un cours sans
 * rubrique, ou dont la rubrique n'est pas publiée, n'est pas montré : dans le doute, on cache.
 */
export function kidsCatalog(catalog: Catalog): Catalog {
  const rubriques = catalog.rubriques.filter((r) => r.slug === KIDS_RUBRIQUE);
  const ids = new Set<string | null>(rubriques.map((r) => r.id));
  return { rubriques, modules: catalog.modules.filter((m) => ids.has(m.rubriqueId)) };
}

/**
 * Pour un adulte : les cours pour enfants après tous les autres. Sans vidéo, ils passeraient
 * sinon devant les cours dont la vidéo est dans une autre langue, et un nouvel apprenant se
 * verrait proposer de commencer par eux.
 */
export function kidsLast(modules: Module[], rubriques: Rubrique[]): Module[] {
  const kids = rubriques.find((r) => r.slug === KIDS_RUBRIQUE)?.id;
  if (!kids) return modules;
  return [...modules.filter((m) => m.rubriqueId !== kids), ...modules.filter((m) => m.rubriqueId === kids)];
}

/** Vrai si la leçon fait partie de ce catalogue (déjà réduit par {@link kidsCatalog} en mode Kids). */
export function hasLesson(catalog: Catalog, moduleSlug: string, courseId: string): boolean {
  return catalog.modules.some((m) => m.slug === moduleSlug && m.lessons.some((l) => l.id === courseId));
}
