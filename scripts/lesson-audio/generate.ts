/**
 * Enregistre d'avance les leçons en haoussa (« Écouter la leçon »), pour les téléphones
 * qui n'ont pas de voix haoussa. Lance-le sur ton ordinateur, jamais dans l'app.
 *
 *   Estimation (aucun envoi, aucun coût) :
 *     node --env-file=.env.local node_modules/.bin/tsx scripts/lesson-audio/generate.ts
 *
 *   Une leçon enregistrée dans un dossier, pour l'écouter avant toute mise en ligne :
 *     … generate.ts --out <dossier> --course <id>
 *
 *   Mise en ligne (une leçon, ou tout le catalogue haoussa ; reprend là où il s'est
 *   arrêté, ne refait pas ce qui existe déjà) :
 *     … generate.ts --write [--course <id>]
 *
 * Voix : VoiceStudio sur cet ordinateur (gratuit, local), voix enregistrée « Nadia
 * (Namu AI) - Hausa » par défaut (VOICESTUDIO_VOICE pour en changer). VoiceStudio doit
 * tourner (`voicestudio status`). Compter ~6 s de calcul par seconde d'audio.
 *
 * --write demande SUPABASE_SERVICE_ROLE_KEY, tapée dans TON terminal (jamais dans un
 * fichier du repo, jamais dans l'app).
 *
 * Le texte de chaque bloc est calculé par le même code que l'app (src/lesson-engine) :
 * un texte modifié change de nom de fichier, et seul ce bloc sera refait.
 *
 * Zarma (leçon pilote) : ajoute `--lang dje`. Le texte vient de `content/pilots/zarma/`
 * (la base n'accepte pas le zarma) et la voix de l'API Namu AI : NAMU_API_KEY dans
 * `.env.local`, NAMU_VOICE pour changer de voix (`mouhamad` par défaut). L'audio rendu
 * est décompté du forfait Namu du mois.
 *
 *     … generate.ts --lang dje --out <dossier>      écouter avant la mise en ligne
 *     … generate.ts --lang dje --write              mettre en ligne
 *
 * `--from <dossier>` avec `--write` : met en ligne les enregistrements déjà faits avec
 * `--out` (ceux qu'on a écoutés), sans repasser par la voix. Seuls les blocs absents du
 * dossier sont refaits.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import dje from '../../src/i18n/locales/dje.json';
import ha from '../../src/i18n/locales/ha.json';
import { parseAuthoredSteps } from '../../src/lesson-engine/authoredSteps';
import { parseLessonContent } from '../../src/lesson-engine/lessonContent';
import { lessonToSteps } from '../../src/lesson-engine/lessonToSteps';
import { mergeAuthoredSteps } from '../../src/lesson-engine/authoredSteps';
import { audioKey, lessonSpeechBlocks, speechLabelsFrom } from '../../src/lesson-engine/speech';

const BUCKET = 'lesson-audio';
/** Silences coupés aux bords, volume homogène (-16 LUFS), comme les guides Namu. */
const FILTER =
  'silenceremove=start_periods=1:start_threshold=-45dB,areverse,' +
  'silenceremove=start_periods=1:start_threshold=-45dB,areverse,' +
  'loudnorm=I=-16:TP=-1.5';
/** Débit de parole moyen observé, pour estimer la durée (caractères par seconde). */
const CHARS_PER_SECOND = 14;

const args = process.argv.slice(2);
const write = args.includes('--write');
const arg = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const onlyCourse = arg('--course');
const LANG = arg('--lang') ?? 'ha';
if (LANG !== 'ha' && LANG !== 'dje') {
  console.error('✗ --lang : ha (par défaut) ou dje.');
  process.exit(1);
}
const zarma = LANG === 'dje';
const LANGUAGE_NAME = zarma ? 'zarma' : 'haoussa';
/** Leçons pilotes en zarma, embarquées dans l'app (`<id>.dje.json`). */
const PILOT_DIR = path.join(__dirname, '../../content/pilots/zarma');
const NAMU_API = 'https://api.namuai-lab.com/v1/speech';
/** Limite de l'API Namu : 2 000 caractères par appel. */
const NAMU_MAX_CHARS = 2000;
const outDir = arg('--out');
const fromDir = arg('--from');

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const voice = process.env.VOICESTUDIO_VOICE ?? 'e74eda26';
const voicestudio = process.env.VOICESTUDIO_CLI ?? 'voicestudio';
const namuKey = process.env.NAMU_API_KEY;
const namuVoice = process.env.NAMU_VOICE ?? 'mouhamad';

function fail(message: string): never {
  console.error(`✗ ${message}`);
  process.exit(1);
}

if (!zarma && (!supabaseUrl || !anonKey)) fail('EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY manquent (--env-file=.env.local).');
if (zarma && write && !supabaseUrl) fail('EXPO_PUBLIC_SUPABASE_URL manque (--env-file=.env.local).');
if (zarma && (outDir || (write && !fromDir)) && !namuKey) fail('NAMU_API_KEY manque (--env-file=.env.local).');
if (write && !serviceKey) fail('--write demande SUPABASE_SERVICE_ROLE_KEY dans le terminal.');
if (write && outDir) fail('Choisis --write (mise en ligne) ou --out (dossier local), pas les deux.');

type CourseRow = { id: string; title: string; body: unknown; steps: unknown };

/** Leçons pilotes en zarma : lues dans le repo, pas dans la base. */
function pilotCourses(): CourseRow[] {
  return readdirSync(PILOT_DIR)
    .filter((name) => name.endsWith('.dje.json'))
    .map((name) => {
      const body = JSON.parse(readFileSync(path.join(PILOT_DIR, name), 'utf8')) as { id?: string; title?: string };
      return { id: body.id ?? name.replace('.dje.json', ''), title: body.title ?? '', body, steps: null };
    })
    .filter((row) => !onlyCourse || row.id === onlyCourse);
}

/** Leçons publiées qui ont un corps en haoussa (lecture publique, clé anonyme). */
async function fetchCourses(): Promise<CourseRow[]> {
  if (zarma) return pilotCourses();
  const url = new URL(`${supabaseUrl}/rest/v1/karatou_courses`);
  url.searchParams.set('select', `id,title,body:lesson_content->${LANG},steps:interactive_steps->${LANG}`);
  url.searchParams.set('status', 'eq.published');
  url.searchParams.set(`lesson_content->${LANG}`, 'not.is.null');
  if (onlyCourse) url.searchParams.set('id', `eq.${onlyCourse}`);
  const res = await fetch(url, { headers: { apikey: anonKey!, Authorization: `Bearer ${anonKey}` } });
  if (!res.ok) fail(`Lecture des leçons : ${res.status} ${await res.text()}`);
  return (await res.json()) as CourseRow[];
}

/** Blocs à enregistrer pour une leçon, exactement comme le lecteur les construit. */
function courseBlocks(row: CourseRow): string[] {
  const body = parseLessonContent(row.body);
  if (!body) return [];
  // En zarma, la leçon pilote n'a pas de vidéo : la langue ne change rien aux blocs lus.
  const derived = lessonToSteps(body, { lang: zarma ? 'fr' : 'ha' });
  const authored = parseAuthoredSteps(row.steps);
  const steps = authored ? mergeAuthoredSteps(derived, authored) : derived;
  return lessonSpeechBlocks(steps, speechLabelsFrom(zarma ? dje.lesson : ha.lesson));
}

const storageHeaders = () => ({ apikey: serviceKey!, Authorization: `Bearer ${serviceKey}` });

/** Enregistrements déjà en ligne : nom → taille. */
async function existingClips(): Promise<Map<string, number>> {
  const found = new Map<string, number>();
  for (let offset = 0; ; offset += 1000) {
    const res = await fetch(`${supabaseUrl}/storage/v1/object/list/${BUCKET}`, {
      method: 'POST',
      headers: { ...storageHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix: `${LANG}/clips`, limit: 1000, offset }),
    });
    if (!res.ok) fail(`Liste des enregistrements : ${res.status} ${await res.text()}`);
    const page = (await res.json()) as { name: string; metadata?: { size?: number } }[];
    for (const file of page) found.set(file.name.replace(/\.mp3$/, ''), file.metadata?.size ?? 0);
    if (page.length < 1000) return found;
  }
}

async function upload(objectPath: string, data: Uint8Array | string, contentType: string, upsert: boolean) {
  const res = await fetch(`${supabaseUrl}/storage/v1/object/${BUCKET}/${objectPath}`, {
    method: 'POST',
    headers: { ...storageHeaders(), 'Content-Type': contentType, 'x-upsert': String(upsert), 'cache-control': '604800' },
    body: typeof data === 'string' ? data : new Blob([data as Uint8Array<ArrayBuffer>]),
  });
  if (!res.ok) fail(`Envoi de ${objectPath} : ${res.status} ${await res.text()}`);
}

/** Secondes d'audio rendues par l'API Namu pendant ce lancement (décomptées du forfait). */
let namuSeconds = 0;

/** Un bloc lu par une voix Namu AI (WAV). Refusé au-delà de 2 000 caractères. */
async function namuSpeech(text: string): Promise<Uint8Array> {
  if (text.length > NAMU_MAX_CHARS) fail(`Bloc trop long pour l'API Namu (${text.length} caractères) : « ${text.slice(0, 60)}… »`);
  for (let attempt = 1; ; attempt += 1) {
    const res = await fetch(NAMU_API, {
      method: 'POST',
      headers: { Authorization: `Bearer ${namuKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voice: namuVoice, language: LANG, format: 'wav' }),
    });
    if (res.ok) {
      namuSeconds += Number(res.headers.get('x-audio-seconds')) || 0;
      return new Uint8Array(await res.arrayBuffer());
    }
    // 429 : trop d'appels à la minute ; 5xx : le modèle se réveille. On attend, puis on réessaie.
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt === 4) fail(`Voix Namu : ${res.status} ${(await res.text()).slice(0, 300)}`);
    await new Promise((resolve) => setTimeout(resolve, (Number(res.headers.get('retry-after')) || 10 * attempt) * 1000));
  }
}

/**
 * Un bloc en MP3 mono 22 kHz 32 kbit/s (~240 Ko par minute), lu par VoiceStudio
 * (haoussa) ou par l'API Namu AI (zarma).
 */
async function synthesize(text: string): Promise<Uint8Array> {
  const dir = mkdtempSync(path.join(tmpdir(), 'lesson-audio-'));
  try {
    const textFile = path.join(dir, 'text.txt');
    const wav = path.join(dir, 'raw.wav');
    const mp3 = path.join(dir, 'clip.mp3');
    if (zarma) {
      writeFileSync(wav, await namuSpeech(text));
    } else {
      writeFileSync(textFile, text);
      // Graine fixe : le même texte donne la même lecture.
      execFileSync(
        voicestudio,
        ['speak', '--voice', voice, '--language', LANG, '--seed', '42', '--overwrite', '-o', wav, '--text-file', textFile],
        { stdio: ['ignore', 'ignore', 'pipe'] },
      );
    }
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-af', FILTER, '-ac', '1', '-ar', '22050', '-c:a', 'libmp3lame', '-b:a', '32k', mp3]);
    return new Uint8Array(readFileSync(mp3));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Un enregistrement déjà fait avec --out (`<n>-<clé>.mp3`), repris tel quel. */
function alreadyRecorded(key: string): Uint8Array | null {
  if (!fromDir) return null;
  const found = (readdirSync(fromDir, { recursive: true }) as string[]).find((name) => name.endsWith(`-${key}.mp3`));
  return found ? new Uint8Array(readFileSync(path.join(fromDir, found))) : null;
}

/** Enregistre dans un dossier, dans l'ordre de la leçon, pour écouter avant la mise en ligne. */
async function saveLocally(perCourse: { row: CourseRow; blocks: string[] }[], unique: Map<string, string>) {
  for (const { row, blocks } of perCourse) {
    const dir = path.join(outDir!, row.id);
    mkdirSync(dir, { recursive: true });
    const index: string[] = [];
    for (const [i, text] of blocks.entries()) {
      const name = `${String(i + 1).padStart(3, '0')}-${audioKey(text)}.mp3`;
      writeFileSync(path.join(dir, name), await synthesize(text));
      index.push(`${name}\t${text}`);
      console.log(`  ${row.id} ${i + 1}/${blocks.length}`);
    }
    writeFileSync(path.join(dir, 'textes.tsv'), index.join('\n') + '\n');
  }
  console.log(`✓ ${unique.size} bloc(s) dans ${outDir} (rien n'est mis en ligne).`);
  if (zarma) console.log(`Forfait Namu : ${Math.round(namuSeconds)} s d'audio rendues.`);
}

async function main() {
  const courses = await fetchCourses();
  const perCourse = courses.map((row) => ({ row, blocks: courseBlocks(row) })).filter((c) => c.blocks.length > 0);
  const unique = new Map<string, string>();
  for (const { blocks } of perCourse) for (const b of blocks) unique.set(audioKey(b), b);

  const chars = [...unique.values()].reduce((sum, b) => sum + b.length, 0);
  const minutes = chars / CHARS_PER_SECOND / 60;
  const report = path.join(process.env.TMPDIR ?? '/tmp', `lesson-audio-${LANG}.json`);
  writeFileSync(
    report,
    JSON.stringify(
      perCourse.map(({ row, blocks }) => ({ id: row.id, title: row.title, blocks: blocks.length, chars: blocks.join('').length })),
      null,
      2,
    ),
  );
  console.log(`Leçons en ${LANGUAGE_NAME} : ${perCourse.length}`);
  console.log(`Blocs à enregistrer : ${unique.size} (${chars.toLocaleString('fr-FR')} caractères)`);
  console.log(`Durée estimée : ~${Math.round(minutes)} min ; poids total ~${Math.round(minutes * 0.24)} Mo`);
  console.log(
    zarma
      ? `Voix Namu AI « ${namuVoice} » : ~${Math.round(minutes * 60)} s décomptées du forfait du mois`
      : `Calcul VoiceStudio estimé : ~${Math.round((minutes * 6) / 60)} h (gratuit, sur cet ordinateur)`,
  );
  console.log(`Détail par leçon : ${report}`);
  if (fromDir) {
    const ready = [...unique.keys()].filter((key) => alreadyRecorded(key)).length;
    console.log(`Déjà enregistrés dans ${fromDir} : ${ready}/${unique.size}`);
  }
  if (outDir) return saveLocally(perCourse, unique);
  if (!write) return console.log('Estimation seulement. --out <dossier> pour écouter, --write pour mettre en ligne.');

  const online = await existingClips();
  const missing = [...unique.entries()].filter(([key]) => !online.has(key));
  console.log(`Déjà en ligne : ${unique.size - missing.length} ; à faire : ${missing.length}`);
  let done = 0;
  for (const [key, text] of missing) {
    const audio = alreadyRecorded(key) ?? (await synthesize(text));
    await upload(`${LANG}/clips/${key}.mp3`, audio, 'audio/mpeg', false);
    online.set(key, audio.byteLength);
    done += 1;
    if (done % 25 === 0 || done === missing.length) console.log(`  ${done}/${missing.length}`);
  }
  // La liste d'une leçon n'est publiée qu'une fois tous ses blocs en ligne.
  for (const { row, blocks } of perCourse) {
    const clips = Object.fromEntries(blocks.map((b) => [audioKey(b), online.get(audioKey(b)) ?? 0]));
    await upload(`${LANG}/courses/${row.id}.json`, JSON.stringify({ version: 1, clips }), 'application/json', true);
  }
  console.log(`✓ ${perCourse.length} leçon(s) prêtes à l'écoute en ${LANGUAGE_NAME}.`);
  if (zarma) console.log(`Forfait Namu : ${Math.round(namuSeconds)} s d'audio rendues.`);
}

void main();
