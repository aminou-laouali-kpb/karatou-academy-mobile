/**
 * Enregistre d'avance les leçons en haoussa (« Écouter la leçon »), pour les téléphones
 * qui n'ont pas de voix haoussa. Lance-le sur ton ordinateur, jamais dans l'app.
 *
 *   Estimation (aucun envoi, aucun coût) :
 *     node --env-file=.env.local node_modules/.bin/tsx scripts/lesson-audio/generate.ts
 *
 *   Une seule leçon, pour écouter la qualité :
 *     … generate.ts --write --course <id>
 *
 *   Tout le catalogue haoussa (ne refait pas ce qui existe déjà) :
 *     … generate.ts --write
 *
 * En mode --write, ces variables viennent de TON terminal (jamais d'un fichier du repo,
 * jamais dans l'app) : SUPABASE_SERVICE_ROLE_KEY, ELEVENLABS_API_KEY. Facultatives :
 * ELEVENLABS_VOICE_ID (voix de la bibliothèque ElevenLabs « Hameefy », narration
 * éducative haoussa, par défaut), ELEVENLABS_MODEL (eleven_v3 par défaut).
 *
 * Le texte de chaque bloc est calculé par le même code que l'app (src/lesson-engine) :
 * un texte modifié change de nom de fichier, et seul ce bloc sera refait.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';

import ha from '../../src/i18n/locales/ha.json';
import { parseAuthoredSteps } from '../../src/lesson-engine/authoredSteps';
import { parseLessonContent } from '../../src/lesson-engine/lessonContent';
import { lessonToSteps } from '../../src/lesson-engine/lessonToSteps';
import { mergeAuthoredSteps } from '../../src/lesson-engine/authoredSteps';
import { audioKey, lessonSpeechBlocks, speechLabelsFrom } from '../../src/lesson-engine/speech';

const LANG = 'ha' as const;
const BUCKET = 'lesson-audio';
/** MP3 mono 22 kHz 32 kbit/s : ~240 Ko par minute, clair pour la voix. */
const OUTPUT_FORMAT = 'mp3_22050_32';
/** Débit de parole moyen observé, pour estimer la durée (caractères par seconde). */
const CHARS_PER_SECOND = 14;

const args = process.argv.slice(2);
const write = args.includes('--write');
const onlyCourse = args.includes('--course') ? args[args.indexOf('--course') + 1] : undefined;

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const elevenKey = process.env.ELEVENLABS_API_KEY;
const voiceId = process.env.ELEVENLABS_VOICE_ID ?? 'sqGAgR2H07HfzhfCVXCb';
const model = process.env.ELEVENLABS_MODEL ?? 'eleven_v3';

function fail(message: string): never {
  console.error(`✗ ${message}`);
  process.exit(1);
}

if (!supabaseUrl || !anonKey) fail('EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY manquent (--env-file=.env.local).');
if (write && (!serviceKey || !elevenKey)) fail('--write demande SUPABASE_SERVICE_ROLE_KEY et ELEVENLABS_API_KEY dans le terminal.');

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

async function synthesize(text: string): Promise<Uint8Array> {
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=${OUTPUT_FORMAT}`,
    {
      method: 'POST',
      headers: { 'xi-api-key': elevenKey!, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text, model_id: model, language_code: LANG }),
    },
  );
  if (!res.ok) fail(`ElevenLabs : ${res.status} ${await res.text()}`);
  return new Uint8Array(await res.arrayBuffer());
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
  console.log(`Crédits ElevenLabs estimés (${model}) : ~${chars.toLocaleString('fr-FR')}`);
  console.log(`Détail par leçon : ${report}`);
  if (!write) return console.log('Estimation seulement. Ajoute --write pour enregistrer.');

  const online = await existingClips();
  const missing = [...unique.entries()].filter(([key]) => !online.has(key));
  console.log(`Déjà en ligne : ${unique.size - missing.length} ; à faire : ${missing.length}`);
  let done = 0;
  for (const [key, text] of missing) {
    const audio = await synthesize(text);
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
