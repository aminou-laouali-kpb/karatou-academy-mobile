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
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import ha from '../../src/i18n/locales/ha.json';
import { parseAuthoredSteps } from '../../src/lesson-engine/authoredSteps';
import { parseLessonContent } from '../../src/lesson-engine/lessonContent';
import { lessonToSteps } from '../../src/lesson-engine/lessonToSteps';
import { mergeAuthoredSteps } from '../../src/lesson-engine/authoredSteps';
import { audioKey, lessonSpeechBlocks, speechLabelsFrom } from '../../src/lesson-engine/speech';

const LANG = 'ha' as const;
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
const outDir = arg('--out');

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const voice = process.env.VOICESTUDIO_VOICE ?? 'e74eda26';
const voicestudio = process.env.VOICESTUDIO_CLI ?? 'voicestudio';

function fail(message: string): never {
  console.error(`✗ ${message}`);
  process.exit(1);
}

if (!supabaseUrl || !anonKey) fail('EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY manquent (--env-file=.env.local).');
if (write && !serviceKey) fail('--write demande SUPABASE_SERVICE_ROLE_KEY dans le terminal.');
if (write && outDir) fail('Choisis --write (mise en ligne) ou --out (dossier local), pas les deux.');

type CourseRow = { id: string; title: string; body: unknown; steps: unknown };

/** Leçons publiées qui ont un corps en haoussa (lecture publique, clé anonyme). */
async function fetchCourses(): Promise<CourseRow[]> {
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
  const derived = lessonToSteps(body, { lang: LANG });
  const authored = parseAuthoredSteps(row.steps);
  const steps = authored ? mergeAuthoredSteps(derived, authored) : derived;
  return lessonSpeechBlocks(steps, speechLabelsFrom(ha.lesson));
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

/** Un bloc lu par VoiceStudio, en MP3 mono 22 kHz 32 kbit/s (~240 Ko par minute). */
function synthesize(text: string): Uint8Array {
  const dir = mkdtempSync(path.join(tmpdir(), 'lesson-audio-'));
  try {
    const textFile = path.join(dir, 'text.txt');
    const wav = path.join(dir, 'raw.wav');
    const mp3 = path.join(dir, 'clip.mp3');
    writeFileSync(textFile, text);
    // Graine fixe : le même texte donne la même lecture.
    execFileSync(
      voicestudio,
      ['speak', '--voice', voice, '--language', LANG, '--seed', '42', '--overwrite', '-o', wav, '--text-file', textFile],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-af', FILTER, '-ac', '1', '-ar', '22050', '-c:a', 'libmp3lame', '-b:a', '32k', mp3]);
    return new Uint8Array(readFileSync(mp3));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Enregistre dans un dossier, dans l'ordre de la leçon, pour écouter avant la mise en ligne. */
function saveLocally(perCourse: { row: CourseRow; blocks: string[] }[], unique: Map<string, string>) {
  for (const { row, blocks } of perCourse) {
    const dir = path.join(outDir!, row.id);
    mkdirSync(dir, { recursive: true });
    const index: string[] = [];
    blocks.forEach((text, i) => {
      const name = `${String(i + 1).padStart(3, '0')}-${audioKey(text)}.mp3`;
      writeFileSync(path.join(dir, name), synthesize(text));
      index.push(`${name}\t${text}`);
      console.log(`  ${row.id} ${i + 1}/${blocks.length}`);
    });
    writeFileSync(path.join(dir, 'textes.tsv'), index.join('\n') + '\n');
  }
  console.log(`✓ ${unique.size} bloc(s) dans ${outDir} (rien n'est mis en ligne).`);
}

async function main() {
  const courses = await fetchCourses();
  const perCourse = courses.map((row) => ({ row, blocks: courseBlocks(row) })).filter((c) => c.blocks.length > 0);
  const unique = new Map<string, string>();
  for (const { blocks } of perCourse) for (const b of blocks) unique.set(audioKey(b), b);

  const chars = [...unique.values()].reduce((sum, b) => sum + b.length, 0);
  const minutes = chars / CHARS_PER_SECOND / 60;
  const report = path.join(process.env.TMPDIR ?? '/tmp', 'lesson-audio-ha.json');
  writeFileSync(
    report,
    JSON.stringify(
      perCourse.map(({ row, blocks }) => ({ id: row.id, title: row.title, blocks: blocks.length, chars: blocks.join('').length })),
      null,
      2,
    ),
  );
  console.log(`Leçons haoussa : ${perCourse.length}`);
  console.log(`Blocs à enregistrer : ${unique.size} (${chars.toLocaleString('fr-FR')} caractères)`);
  console.log(`Durée estimée : ~${Math.round(minutes)} min ; poids total ~${Math.round(minutes * 0.24)} Mo`);
  console.log(`Calcul VoiceStudio estimé : ~${Math.round((minutes * 6) / 60)} h (gratuit, sur cet ordinateur)`);
  console.log(`Détail par leçon : ${report}`);
  if (outDir) return saveLocally(perCourse, unique);
  if (!write) return console.log('Estimation seulement. --out <dossier> pour écouter, --write pour mettre en ligne.');

  const online = await existingClips();
  const missing = [...unique.entries()].filter(([key]) => !online.has(key));
  console.log(`Déjà en ligne : ${unique.size - missing.length} ; à faire : ${missing.length}`);
  let done = 0;
  for (const [key, text] of missing) {
    const audio = synthesize(text);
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
  console.log(`✓ ${perCourse.length} leçon(s) prêtes à l'écoute en haoussa.`);
}

void main();
