import type { Lang, Option, Step } from './types';

/**
 * Étapes rédigées (fiche §6.1, priorité 1), stockées dans
 * `karatou_courses.interactive_steps[lang]`. TypeScript pur.
 *
 * Deux règles tiennent le lecteur et le serveur d'accord :
 * - les questions du quiz restent celles de `lesson_content` (`q1`, `q2`…) :
 *   `karatou_submit_quiz` les corrige par position. Une étape rédigée ne peut
 *   donc pas prendre un identifiant `qN` ; `mergeAuthoredSteps` remet le quiz ;
 * - l'intro et la vidéo viennent de `lesson_content` quand le rédacteur ne les
 *   a pas écrites : la vidéo reste celle que le studio web gère.
 */

const LANGS: readonly Lang[] = ['fr', 'en', 'ha'];
/** Identifiants réservés : quiz de `lesson_content` et questions reposées (session). */
const RESERVED_ID = /^q\d+$|~again$/;
const YOUTUBE_ID = /^[\w-]{11}$/;

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.map(str).filter(Boolean) : []);
const unique = (items: string[]) => new Set(items).size === items.length;

function options(value: unknown): Option[] | null {
  if (!Array.isArray(value)) return null;
  const parsed = value
    .filter(isRecord)
    .map((option) => ({ key: str(option.key), text: str(option.text) }))
    .filter((option) => option.key && option.text);
  return parsed.length >= 2 && unique(parsed.map((o) => o.key)) ? parsed : null;
}

/** Nombre de trous `{{0}}`, `{{1}}`… d'un modèle ; -1 s'ils ne se suivent pas depuis 0. */
export function templateBlanks(template: string): number {
  const indexes = [...template.matchAll(/\{\{(\d+)\}\}/g)].map((match) => Number(match[1]));
  const distinct = [...new Set(indexes)].sort((a, b) => a - b);
  return distinct.every((value, index) => value === index) && distinct.length === indexes.length
    ? distinct.length
    : -1;
}

/** Chaque mot de la réponse est pris dans la banque (avec ses répétitions). */
function bankHolds(bank: string[], words: string[]): boolean {
  const left = [...bank];
  return words.every((word) => {
    const at = left.indexOf(word);
    if (at < 0) return false;
    left.splice(at, 1);
    return true;
  });
}

/** Une étape rédigée validée, ou `null` si elle bloquerait la leçon. */
export function parseStep(value: unknown): Step | null {
  if (!isRecord(value)) return null;
  const id = str(value.id);
  if (!id || RESERVED_ID.test(id)) return null;
  const explanation = str(value.explanation);

  switch (value.type) {
    case 'intro': {
      const title = str(value.title);
      const minutes = typeof value.estMinutes === 'number' && value.estMinutes > 0 ? value.estMinutes : 5;
      return title
        ? { type: 'intro', id, title, objective: str(value.objective), estMinutes: minutes }
        : null;
    }
    case 'video': {
      const youtubeId = str(value.youtubeId);
      const videoLang = LANGS.find((lang) => lang === value.videoLang);
      return YOUTUBE_ID.test(youtubeId) && videoLang ? { type: 'video', id, youtubeId, videoLang } : null;
    }
    case 'explain': {
      const body = str(value.body);
      if (!body) return null;
      const title = str(value.title);
      const imageUrl = str(value.imageUrl);
      return {
        type: 'explain',
        id,
        ...(title ? { title } : {}),
        body,
        ...(imageUrl.startsWith('https://') ? { imageUrl } : {}),
      };
    }
    case 'predict_reveal': {
      const challenge = str(value.challenge);
      const solution = str(value.solution);
      const title = str(value.title);
      return challenge && solution
        ? {
            type: 'predict_reveal',
            id,
            ...(title ? { title } : {}),
            challenge,
            solution,
            impact: str(value.impact),
          }
        : null;
    }
    case 'checklist': {
      const items = strings(value.items);
      return items.length > 0
        ? { type: 'checklist', id, title: str(value.title), items, observation: str(value.observation) }
        : null;
    }
    case 'mcq': {
      const opts = options(value.options);
      const prompt = str(value.prompt);
      const answer = str(value.answer);
      return prompt && opts?.some((o) => o.key === answer)
        ? { type: 'mcq', id, prompt, options: opts, answer, explanation }
        : null;
    }
    case 'multi': {
      const opts = options(value.options);
      const prompt = str(value.prompt);
      const answers = strings(value.answers);
      const keys = opts?.map((o) => o.key) ?? [];
      return prompt && opts && answers.length > 0 && unique(answers) && answers.every((a) => keys.includes(a))
        ? { type: 'multi', id, prompt, options: opts, answers, explanation }
        : null;
    }
    case 'true_false': {
      const statement = str(value.statement);
      return statement && typeof value.answer === 'boolean'
        ? { type: 'true_false', id, statement, answer: value.answer, explanation }
        : null;
    }
    case 'fill_blank': {
      const template = str(value.template);
      const bank = strings(value.bank);
      const answer = strings(value.answer);
      return answer.length > 0 && templateBlanks(template) === answer.length && bankHolds(bank, answer)
        ? { type: 'fill_blank', id, template, bank, answer, explanation }
        : null;
    }
    case 'order': {
      const itemsInOrder = strings(value.itemsInOrder);
      return itemsInOrder.length >= 2 && unique(itemsInOrder)
        ? { type: 'order', id, prompt: str(value.prompt), itemsInOrder, explanation }
        : null;
    }
    case 'match': {
      const pairs = (Array.isArray(value.pairs) ? value.pairs : [])
        .filter(isRecord)
        .map((pair) => ({ left: str(pair.left), right: str(pair.right) }))
        .filter((pair) => pair.left && pair.right);
      return pairs.length >= 2 && unique(pairs.map((p) => p.left)) && unique(pairs.map((p) => p.right))
        ? { type: 'match', id, prompt: str(value.prompt), pairs }
        : null;
    }
    case 'reflection': {
      const prompt = str(value.prompt);
      return prompt ? { type: 'reflection', id, prompt } : null;
    }
    case 'recap': {
      const points = strings(value.points);
      return points.length > 0 ? { type: 'recap', id, points } : null;
    }
    default:
      return null;
  }
}

/**
 * Lit `interactive_steps[lang]` (non typé). Une étape abîmée ou en double est
 * retirée ; `null` s'il ne reste aucune étape de contenu (on rejoue alors
 * l'adaptateur `lessonToSteps`).
 */
export function parseAuthoredSteps(value: unknown): Step[] | null {
  if (!Array.isArray(value)) return null;
  const seen = new Set<string>();
  const steps: Step[] = [];
  for (const raw of value) {
    const step = parseStep(raw);
    if (!step || seen.has(step.id)) continue;
    seen.add(step.id);
    steps.push(step);
  }
  return steps.some((step) => step.type !== 'intro' && step.type !== 'video') ? steps : null;
}

const QUIZ_ID = /^q\d+$/;
const CLOSING: readonly Step['type'][] = ['reflection', 'recap'];

/**
 * Suite jouée quand une leçon a des étapes rédigées : intro et vidéo dérivées
 * si le rédacteur ne les a pas écrites, ses étapes, puis le quiz de
 * `lesson_content` juste avant la réflexion et le récap de fin.
 * `derived` = `lessonToSteps(...)` (déjà sans vidéo hors ligne).
 */
export function mergeAuthoredSteps(
  derived: Step[],
  authored: Step[],
  options: { offline?: boolean } = {},
): Step[] {
  const own = options.offline ? authored.filter((step) => step.type !== 'video') : authored;
  const intro = own.find((step) => step.type === 'intro') ?? derived.find((step) => step.type === 'intro');
  const video = authored.some((step) => step.type === 'video')
    ? undefined
    : derived.find((step) => step.type === 'video');
  const rest = own.filter((step) => step.type !== 'intro');

  // Les étapes de clôture qui terminent la suite rédigée restent à la fin.
  let cut = rest.length;
  while (cut > 0 && CLOSING.includes(rest[cut - 1]!.type)) cut -= 1;
  const quiz = derived.filter((step) => step.type === 'mcq' && QUIZ_ID.test(step.id));

  return [
    ...(intro ? [intro] : []),
    ...(video ? [video] : []),
    ...rest.slice(0, cut),
    ...quiz,
    ...rest.slice(cut),
  ];
}
