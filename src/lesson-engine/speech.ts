/**
 * « Écouter la leçon » : le texte lu à voix haute pour chaque étape (voix du téléphone,
 * aucune donnée). TypeScript pur, sans React : l'écran se charge de la lecture.
 */
import type { Draft } from './draft';
import type { Phase } from './session';
import type { Step } from './types';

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

/**
 * Texte à lire pour l'étape. Avant la réponse : la question et les choix, jamais la
 * solution. Après : le retour et l'explication. `null` quand il n'y a rien à lire (vidéo).
 */
export function stepSpeech(
  step: Step,
  labels: SpeechLabels,
  state: { phase: Phase; draft?: Draft } = { phase: 'answering' },
): string | null {
  if (state.phase !== 'answering' && 'explanation' in step) {
    return join([sentence(labels.feedback(state.phase)), sentence(step.explanation)]);
  }
  switch (step.type) {
    case 'intro':
      return join([
        sentence(step.title),
        step.objective ? sentence(`${labels.objective} : ${step.objective}`) : null,
      ]);
    case 'video':
      return null;
    case 'explain':
      return join([sentence(step.title), sentence(step.body)]);
    case 'predict_reveal':
      return join([
        sentence(step.title),
        sentence(`${labels.challenge} : ${step.challenge}`),
        state.draft?.revealed ? sentence(`${labels.solution} : ${step.solution}`) : null,
        state.draft?.revealed ? sentence(`${labels.impact} : ${step.impact}`) : null,
      ]);
    case 'checklist':
      return join([sentence(step.title), ...step.items.map(sentence), sentence(step.observation)]);
    case 'mcq':
    case 'multi':
      return join([sentence(step.prompt), ...options(step.options)]);
    case 'true_false':
      return join([sentence(step.statement), sentence(`${labels.true} ? ${labels.false} ?`)]);
    case 'fill_blank':
      return join([sentence(step.template), sentence(step.bank.join(', '))]);
    case 'order':
      // Dans l'ordre affiché (mélangé), jamais dans le bon ordre.
      return join([sentence(step.prompt), ...(state.draft?.order ?? []).map(sentence)]);
    case 'match':
      // Les termes seuls : leurs définitions sont mélangées à l'écran.
      return join([sentence(step.prompt), ...step.pairs.map((p) => sentence(p.left))]);
    case 'reflection':
      return sentence(step.prompt);
    case 'recap':
      return join([sentence(labels.recap), ...step.points.map(sentence)]);
  }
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
