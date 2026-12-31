import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, ProgressBar, SegmentedProgressBar, Text } from '@/components/ui';
import { ContentLanguage } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/store';
import { useCatalog, useProgress } from '@/features/catalog/api';
import { finishLesson } from '@/features/lesson/finish';
import { lessonKey, useLessonStore } from '@/features/lesson/store';
import type { Language, UiLanguage } from '@/i18n';
import {
  advance,
  answerLabel,
  XP,
  check,
  currentStep,
  initialDraft,
  isFinished,
  markVideoWatched,
  isGraded,
  isRequeued,
  keepsDraftOnRetry,
  lessonToSteps,
  mergeAuthoredSteps,
  progressOf,
  progressSteps,
  quizStillPassable,
  retry,
  startSession,
  toAnswer,
  type Draft,
  type LessonContent,
  type Session,
  type Step,
} from '@/lesson-engine';
import { useIsOffline } from '@/lib/network';
import { colors } from '@/theme/tokens';

import { FeedbackPanel } from './FeedbackPanel';
import { ListenButton } from './ListenButton';
import { RENDERABLE, StepRenderer } from './StepRenderer';

/** Nombre d'étapes au-delà duquel la barre segmentée devient continue. */
const MAX_SEGMENTS = 12;

export function Player({
  moduleSlug,
  courseId,
  lang,
  body,
  bodyLang,
  steps: authoredSteps,
  stepsAsIs = false,
  preview = false,
  startAt = 0,
  speechLang,
  onFinished,
}: {
  moduleSlug: string;
  courseId: string;
  lang: Language;
  body: LessonContent;
  bodyLang: Language;
  /**
   * Étapes rédigées (fiche §6.1, priorité 1) : `karatou_courses.interactive_steps`,
   * lues par `useLessonBody`. Complétées par l'intro, la vidéo et le quiz du corps
   * (`mergeAuthoredSteps`) ; sans elles, `lessonToSteps` dérive tout du corps.
   */
  steps?: Step[];
  /** Galerie dev : joue `steps` telles quelles, sans intro, vidéo ni quiz du corps. */
  stepsAsIs?: boolean;
  /** Aperçu (écran dev) : rien n'est envoyé au serveur. */
  preview?: boolean;
  /** Écran dev : démarre directement à cette étape. */
  startAt?: number;
  /**
   * Langue lue par « Écouter », quand elle n'est pas une langue de la base : la leçon
   * pilote en zarma (bêta). Par défaut, la langue du corps.
   */
  speechLang?: UiLanguage;
  /**
   * Leçon pilote : appelé à la fin, à la place de l'écran de fin de leçon. Rien n'est
   * compté (ni XP ni progression).
   */
  onFinished?: () => void;
}) {
  const { t } = useTranslation();
  const offline = useIsOffline();
  const catalog = useCatalog();
  const progress = useProgress();
  const userId = useAuth((s) => s.session?.user.id);
  const key = lessonKey(moduleSlug, courseId, lang);
  const session = useLessonStore((s) => (s.active?.key === key ? s.active.session : null));
  const setActive = useLessonStore((s) => s.setActive);
  const setLastSummary = useLessonStore((s) => s.setLastSummary);

  const module = catalog.data?.modules.find((m) => m.slug === moduleSlug);
  const lessonIndex = module?.lessons.findIndex((l) => l.id === courseId) ?? -1;
  const lesson = lessonIndex >= 0 ? module?.lessons[lessonIndex] : undefined;

  /** Vrai dès le premier appui sur « Terminer » : un double appui n'envoie pas deux tentatives. */
  const finishing = useRef(false);

  // Reprend la leçon en cours (appel entrant, app tuée) ou en démarre une nouvelle.
  useEffect(() => {
    finishing.current = false;
    if (session && !isFinished(session)) return;
    const derive = () => lessonToSteps(body, { lang: bodyLang, duration: lesson?.duration, offline });
    const played = !authoredSteps
      ? derive()
      : stepsAsIs
        ? authoredSteps
        : mergeAuthoredSteps(derive(), authoredSteps, { offline });
    // Même règle pour une vidéo posée dans des étapes rédigées : jamais dans une autre
    // langue que le texte (l'écran de démo, `stepsAsIs`, montre ses étapes telles quelles).
    const foreignVideo = (step: Step) => step.type === 'video' && !stepsAsIs && step.videoLang !== bodyLang;
    const steps = played.filter((step) => RENDERABLE.has(step.type) && !foreignVideo(step));
    const fresh = startSession(steps, Date.now());
    setActive({ key, session: { ...fresh, index: Math.min(startAt, Math.max(0, steps.length - 1)) } });
    // Démarrage unique par leçon : la connexion ou le catalogue qui changent ensuite ne relancent rien.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = useCallback((next: Session) => setActive({ key, session: next }), [key, setActive]);

  const close = useCallback(() => {
    const leave = () => {
      setActive(null);
      router.back();
    };
    if (!session || session.index === 0) return leave();
    Alert.alert(t('lesson.quitTitle'), t('lesson.quitBody'), [
      { text: t('lesson.quitCancel'), style: 'cancel' },
      { text: t('lesson.quitConfirm'), style: 'destructive', onPress: leave },
    ]);
  }, [session, setActive, t]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, [close]);

  const alreadyDone = (progress.data ?? []).some(
    (r) => r.moduleSlug === moduleSlug && r.courseId === courseId,
  );

  // Jamais lue sur ce téléphone : `data` peut ne contenir que les leçons en attente d'envoi.
  const progressKnown = progress.dataUpdatedAt > 0;

  const finish = (done: Session) => {
    if (finishing.current || (!onFinished && !userId && !preview)) return;
    finishing.current = true;
    if (onFinished) {
      setActive(null);
      onFinished();
      return;
    }
    const summary = finishLesson({
      userId: userId ?? '',
      send: !preview,
      moduleSlug,
      courseId,
      title: lesson?.title ?? body.title,
      lang: bodyLang,
      session: done,
      body: stepsAsIs ? undefined : body,
      firstCompletion: !alreadyDone,
      xpKnown: progressKnown,
    });
    setLastSummary(summary);
    setActive(null);
    router.replace('/lesson-complete');
  };

  const step = session ? currentStep(session) : undefined;
  if (!session || !step) {
    return (
      <Shell onClose={close}>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.blue[500]} accessibilityLabel={t('lesson.loading')} />
        </View>
      </Shell>
    );
  }

  const { done, total } = progressSteps(session);
  const progressLabel = t('lesson.progress', { current: done + 1, total });
  // « +2 XP » seulement s'ils seront crédités : ni en rejeu (25 % du bonus, arrondi en fin
  // de leçon), ni sur une leçon pilote, ni une fois le quiz perdu, ni sans connaître la progression.
  const earnsXp =
    !onFinished &&
    progressKnown &&
    !alreadyDone &&
    quizStillPassable(session, stepsAsIs ? undefined : body.quizKey);

  return (
    <ContentLanguage value={speechLang ?? bodyLang}>
      <Shell
        onClose={close}
        progress={
          // Au-delà de 12 étapes, les cases deviennent des points : barre continue.
          total <= MAX_SEGMENTS ? (
            <SegmentedProgressBar total={total} completed={done} accessibilityLabel={progressLabel} />
          ) : (
            <ProgressBar value={progressOf(session)} accessibilityLabel={progressLabel} />
          )
        }
      >
        <StepView
          key={`${session.index}-${step.id}`}
          session={session}
          lang={lang}
          speechLang={speechLang ?? bodyLang}
          courseId={courseId}
          notice={
            step.type === 'intro' && bodyLang !== lang
              ? t('lesson.bodyLangNotice', {
                  language: t(`languageName.${lang}`),
                  shown: t(`languageName.${bodyLang}`),
                })
              : undefined
          }
          lessonNumber={lessonIndex >= 0 ? lessonIndex + 1 : undefined}
          reflectionKey={`${moduleSlug}/${courseId}`}
          hideXp={!earnsXp}
          onUpdate={update}
          onFinish={finish}
        />
      </Shell>
    </ContentLanguage>
  );
}

/**
 * Une étape : contenu défilant + bouton ou feuille de feedback en bas. Remontée à chaque étape.
 * Exportée pour la révision (E16), qui pose ses cartes avec les mêmes composants.
 */
export function StepView({
  session,
  lang,
  speechLang,
  courseId,
  notice,
  lessonNumber,
  reflectionKey,
  hideXp = false,
  onUpdate,
  onFinish,
}: {
  session: Session;
  lang: Language;
  /** Langue du contenu, pour « Écouter » ; sans elle, pas de bouton (révision). */
  speechLang?: UiLanguage;
  /** Pour les leçons enregistrées d'avance (haoussa). */
  courseId?: string;
  notice?: string;
  lessonNumber?: number;
  reflectionKey: string;
  /** Pas de gain affiché par question : révision (XP forfaitaire), rejeu, quiz perdu… */
  hideXp?: boolean;
  onUpdate: (session: Session) => void;
  onFinish: (session: Session) => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<Draft>(() => initialDraft(currentStep(session)!));
  const { bottom } = useSafeAreaInsets();
  const reflection = useLessonStore((s) => s.reflections[reflectionKey] ?? '');
  const setReflection = useLessonStore((s) => s.setReflection);
  const step = currentStep(session)!;
  const { phase } = session;

  // La bonne réponse s'affiche sous ces exercices, hors de l'écran sur un petit téléphone.
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const answerBelow =
    phase === 'revealed' && (step.type === 'order' || step.type === 'match' || step.type === 'fill_blank');
  useEffect(() => {
    if (answerBelow) scroll.current?.scrollToEnd({ animated: true });
  }, [answerBelow]);

  // Clavier ouvert : la zone rétrécit. Le champ de réflexion est tout en bas, on l'y ramène.
  const keepFieldVisible = () => {
    if (TextInput.State.currentlyFocusedInput()) scroll.current?.scrollToEnd({ animated: true });
  };

  const next = () => {
    const moved = advance(session, Date.now());
    if (isFinished(moved)) onFinish(moved);
    else onUpdate(moved);
  };

  let footer;
  if (isGraded(step) && phase !== 'answering') {
    footer = (
      <FeedbackPanel
        phase={phase}
        explanation={'explanation' in step ? step.explanation : ''}
        // Réponse courte dans le titre ; sinon (ordre, association) elle est montrée dans l'étape.
        answerLabel={answerLabel(step, { true: t('lesson.true'), false: t('lesson.false') })}
        xp={hideXp || isRequeued(step) ? 0 : session.misses === 0 ? XP.firstTry : XP.afterRetry}
        again={isRequeued(step)}
        bottomInset={bottom}
        onPress={() => {
          if (phase === 'incorrect') {
            // Seconde chance : on corrige un exercice manipulé, on refait un choix simple.
            setDraft((current) => (keepsDraftOnRetry(step) ? current : initialDraft(step)));
            onUpdate(retry(session));
          } else next();
        }}
      />
    );
  } else {
    const answer = isGraded(step) ? toAnswer(step, draft) : null;
    const cta = isGraded(step)
      ? {
          label: t('lesson.check'),
          disabled: answer === null,
          onPress: () => {
            if (!answer) return;
            const checked = check(session, answer);
            void Haptics.notificationAsync(
              checked.phase === 'correct'
                ? Haptics.NotificationFeedbackType.Success
                : Haptics.NotificationFeedbackType.Error,
            );
            onUpdate(checked);
          },
        }
      : step.type === 'predict_reveal' && !draft.revealed
        ? {
            label: t('lesson.reveal'),
            disabled: false,
            onPress: () => setDraft({ ...draft, revealed: true }),
          }
        : {
            label:
              step.type === 'intro'
                ? t('lesson.start')
                : step.type === 'checklist'
                  ? t('lesson.done')
                  : session.index === session.steps.length - 1
                    ? t('lesson.finish')
                    : t('lesson.continue'),
            disabled: false,
            onPress: next,
          };
    footer = (
      <View className="px-5 pt-3" style={{ paddingBottom: bottom + 8 }}>
        <Button testID="lesson-cta" label={cta.label} disabled={cta.disabled} onPress={cta.onPress} />
      </View>
    );
  }

  return (
    <>
      <ScrollView
        ref={scroll}
        onLayout={keepFieldVisible}
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="flex-grow gap-4 px-5 pb-8"
      >
        {speechLang ? (
          <ListenButton
            step={step}
            phase={phase}
            revealed={draft.revealed}
            lang={speechLang}
            courseId={courseId}
          />
        ) : null}
        {notice ? (
          <View className="mt-4 rounded-md bg-gray-100 px-3 py-2">
            <Text variant="meta">{notice}</Text>
          </View>
        ) : null}
        <StepRenderer
          step={step}
          phase={phase}
          draft={draft}
          setDraft={setDraft}
          lang={lang}
          lessonNumber={lessonNumber}
          videoLabel={t('lesson.video')}
          reflection={reflection}
          onReflection={(text) => setReflection(reflectionKey, text)}
          onVideoWatched={() => onUpdate(markVideoWatched(session))}
        />
      </ScrollView>
      {footer}
    </>
  );
}

/** Cadre du lecteur : bouton ✕ et barre segmentée en haut, plein écran. */
export function Shell({
  children,
  onClose,
  progress,
}: {
  children: React.ReactNode;
  onClose: () => void;
  progress?: React.ReactNode;
}) {
  const { t } = useTranslation();
  return (
    // Pas de marge basse ici : le bas (bouton ou feuille de feedback) va jusqu'au bord de l'écran.
    <SafeAreaView className="flex-1 bg-gray-50" edges={['top']}>
      <StatusBar style="dark" />
      {/* Android aussi : l'app va d'un bord à l'autre de l'écran, le système ne la réduit plus au clavier. */}
      <KeyboardAvoidingView className="flex-1" behavior="padding">
        <View className="min-h-[52px] flex-row items-center gap-2 px-3">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('lesson.close')}
            onPress={onClose}
            className="h-11 w-11 items-center justify-center"
          >
            <Ionicons name="close" size={28} color={colors.gray[500]} />
          </Pressable>
          <View className="flex-1 pr-2">{progress}</View>
        </View>
        {children}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
