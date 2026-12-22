/**
 * « Écouter la leçon » : le texte lu à voix haute pour chaque étape (voix du téléphone,
 * aucune donnée). TypeScript pur, sans React : l'écran se charge de la lecture.
 */
import { bankOrder, initialDraft } from './draft';
import type { Phase } from './session';
import { isGraded, type Step } from './types';

/** Mots lus autour du contenu, dans la langue de l'interface. */
export type SpeechLabels = {
  objective: string;
  challenge: string;
  solution: string;
  impact: string;
  recap: string;
  true: string;
  false: string;
  /** Titre du retour, selon la réponse (« Bien joué ! », « Pas tout à fait »…). */
  feedback: (phase: Exclude<Phase, 'answering'>) => string;
};

/** Textes de la section `lesson` d'un fichier de langue (`src/i18n/locales/*.json`). */
type LessonDictionary = Record<string, unknown>;

/**
 * Les mots lus autour du contenu, pris dans le fichier de langue de la leçon. Partagé
 * par l'app et le script d'enregistrement : les deux lisent exactement le même texte.
 */
export function speechLabelsFrom(lesson: LessonDictionary): SpeechLabels {
  const t = (key: string) => (typeof lesson[key] === 'string' ? (lesson[key] as string) : '');
  return {
    objective: t('objective'),
    challenge: t('challenge'),
    solution: t('solution'),
    impact: t('impact'),
    recap: t('recap'),
    true: t('true'),
    false: t('false'),
    feedback: (phase) =>
      phase === 'correct' ? t('correctTitle') : phase === 'incorrect' ? t('incorrectTitle') : t('revealedShownTitle'),
  };
}

/** Limite de texte par lecture (Android refuse au-delà de 4 000 caractères). */
export const SPEECH_CHUNK = 3000;

/**
 * Nettoie un texte pour la voix : sans emojis, sans balises Markdown ni trous « {{0}} »,
 * espaces réduits. Les « ___ » deviennent une pause.
 */
export function cleanForSpeech(text: string): string {
  return text
    .replace(/\{\{\d+\}\}/g, ' … ')
    .replace(/_{2,}/g, ' … ')
    .replace(/[*#`>~|]/g, ' ')
    .replace(/\p{Extended_Pictographic}|️|‍/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Une phrase par morceau du texte, terminée par un point pour marquer la pause. */
function sentence(text: string | undefined): string | null {
  const clean = cleanForSpeech(text ?? '');
  if (!clean) return null;
  return /[.!?…:;]$/.test(clean) ? clean : `${clean}.`;
}

function join(parts: (string | null | undefined)[]): string | null {
  const text = parts.filter((p): p is string => !!p).join(' ');
  return text.length > 0 ? text : null;
}

const options = (list: { key: string; text: string }[]) =>
  list.map((o) => sentence(`${o.key.toUpperCase()}, ${o.text}`));

/** Morceaux lus l'un après l'autre (un enregistrement chacun, réutilisable). */
export type SpeechBlocks = string[];

const blocks = (...parts: (string | null)[]): SpeechBlocks => parts.filter((p): p is string => !!p);

/**
 * Ce qu'on lit pour l'étape, en blocs. Avant la réponse : la question et les choix,
 * dans l'ordre affiché, jamais la solution. Après : le retour, puis l'explication.
 * Défi révélé : seulement la solution (le défi vient d'être lu). Vide : rien à lire.
 *
 * Ne dépend pas de ce que l'apprenant manipule (ordre, mots placés) : le texte d'une
 * étape est fixe, ce qui permet de l'enregistrer d'avance.
 */
export function stepSpeech(
  step: Step,
  labels: SpeechLabels,
  state: { phase: Phase; revealed?: boolean } = { phase: 'answering' },
): SpeechBlocks {
  if (state.phase !== 'answering' && isGraded(step)) {
    // L'association n'a pas d'explication : le verdict seul.
    return blocks(sentence(labels.feedback(state.phase)), sentence('explanation' in step ? step.explanation : ''));
  }
  switch (step.type) {
    case 'intro':
      return blocks(
        join([sentence(step.title), step.objective ? sentence(`${labels.objective} : ${step.objective}`) : null]),
      );
    case 'video':
      return [];
    case 'explain':
      return blocks(join([sentence(step.title), sentence(step.body)]));
    case 'predict_reveal':
      return state.revealed
        ? blocks(
            join([sentence(`${labels.solution} : ${step.solution}`), sentence(`${labels.impact} : ${step.impact}`)]),
          )
        : blocks(join([sentence(step.title), sentence(`${labels.challenge} : ${step.challenge}`)]));
    case 'checklist':
      return blocks(join([sentence(step.title), ...step.items.map(sentence), sentence(step.observation)]));
    case 'mcq':
    case 'multi':
      return blocks(join([sentence(step.prompt), ...options(step.options)]));
    case 'true_false':
      return blocks(join([sentence(step.statement), sentence(`${labels.true} ? ${labels.false} ?`)]));
    case 'fill_blank':
      // La banque dans l'ordre affiché (mélangé) : l'ordre d'origine donnerait la réponse.
      return blocks(
        join([sentence(step.template), sentence(bankOrder(step).map((i) => step.bank[i]).join(', '))]),
      );
    case 'order':
      // Dans l'ordre mélangé du départ, jamais dans le bon ordre.
      return blocks(join([sentence(step.prompt), ...(initialDraft(step).order ?? []).map(sentence)]));
    case 'match':
      // Les termes seuls : leurs définitions sont mélangées à l'écran.
      return blocks(join([sentence(step.prompt), ...step.pairs.map((p) => sentence(p.left))]));
    case 'reflection':
      return blocks(sentence(step.prompt));
    case 'recap':
      return blocks(join([sentence(labels.recap), ...step.points.map(sentence)]));
  }
}

/**
 * Tous les blocs qu'une leçon peut faire entendre (avant et après chaque réponse) :
 * la liste à enregistrer d'avance. Sans doublon, dans l'ordre de la leçon.
 */
export function lessonSpeechBlocks(steps: Step[], labels: SpeechLabels): SpeechBlocks {
  const all = new Set<string>();
  for (const step of steps) {
    stepSpeech(step, labels).forEach((b) => all.add(b));
    if (step.type === 'predict_reveal') {
      stepSpeech(step, labels, { phase: 'answering', revealed: true }).forEach((b) => all.add(b));
    }
    if (isGraded(step)) {
      for (const phase of ['correct', 'incorrect', 'revealed'] as const) {
        stepSpeech(step, labels, { phase }).forEach((b) => all.add(b));
      }
    }
  }
  return [...all];
}

/**
 * Nom stable d'un bloc enregistré : deux empreintes FNV-1a 32 bits (graines
 * différentes) et la longueur. Un texte modifié change de nom, donc d'enregistrement.
 */
export function audioKey(text: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x5bd1e995);
  }
  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, '0');
  return `${hex(a)}${hex(b)}-${text.length.toString(16)}`;
}

/**
 * Découpe un long texte en morceaux lisibles d'une traite, aux fins de phrase
 * (à défaut aux espaces), chacun d'au plus `max` caractères.
 */
export function speechChunks(text: string, max = SPEECH_CHUNK): string[] {
  const chunks: string[] = [];
  let rest = text.trim();
  while (rest.length > max) {
    const head = rest.slice(0, max);
    const cut = Math.max(head.lastIndexOf('. '), head.lastIndexOf('? '), head.lastIndexOf('! '));
    const at = cut > max / 3 ? cut + 1 : head.lastIndexOf(' ') > 0 ? head.lastIndexOf(' ') : max;
    chunks.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }
  if (rest) chunks.push(rest);
  return chunks;
}
