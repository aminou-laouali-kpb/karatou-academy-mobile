import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { ScrollView } from 'react-native';

import i18n from '@/i18n';
import { finishLesson } from '@/features/lesson/finish';
import { useLessonStore, type LessonSummary } from '@/features/lesson/store';
import { parseLessonContent, type LessonContent, type Step } from '@/lesson-engine';
import { SAMPLE_STEPS } from '@/lesson-engine/samples/steps';

import { Player } from '../LessonPlayer';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(),
  notificationAsync: jest.fn(),
  impactAsync: jest.fn(),
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('expo-router', () => ({ router: { back: jest.fn(), replace: jest.fn(), push: jest.fn() } }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
const mockProgress: { data: object[] | undefined; dataUpdatedAt: number } = { data: [], dataUpdatedAt: 1 };
jest.mock('@/features/catalog/api', () => ({
  useCatalog: () => ({ data: undefined }),
  useProgress: () => mockProgress,
}));
jest.mock('@/features/lesson/finish', () => ({ finishLesson: jest.fn() }));
jest.mock('@/features/catalog/components/IntroVideo', () => ({ IntroVideo: () => null }));

const body = { title: 'Démo' } as LessonContent;

async function play(steps: Step[], id: string) {
  await render(
    <QueryClientProvider client={new QueryClient()}>
      <Player moduleSlug="dev" courseId={id} lang="fr" body={body} bodyLang="fr" steps={steps} stepsAsIs preview />
    </QueryClientProvider>,
  );
}

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => {
  useLessonStore.getState().setActive(null);
  Object.assign(mockProgress, { data: [], dataUpdatedAt: 1 });
});

describe('Player : exercices S5', () => {
  it('vrai/faux : Vérifier désactivé, puis feuille verte avec +2 XP', async () => {
    await play([SAMPLE_STEPS.true_false, SAMPLE_STEPS.recap], 'tf');
    expect(screen.getByRole('button', { name: 'Vérifier' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('radio', { name: 'Faux' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Vérifier' }));
    expect(screen.getByText('+2 XP')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Continuer' }));
    expect(screen.getByText(/À retenir/)).toBeOnTheScreen();
  });

  it('association du glossaire : seconde chance qui garde les paires, puis question reposée', async () => {
    const step = {
      ...SAMPLE_STEPS.match,
      pairs: SAMPLE_STEPS.match.type === 'match' ? SAMPLE_STEPS.match.pairs.slice(0, 2) : [],
    } as Step;
    await play([step], 'match');
    const pairs = step.type === 'match' ? step.pairs : [];
    // Appairage inversé (faux).
    await fireEvent.press(screen.getByRole('button', { name: pairs[0]!.left }));
    await fireEvent.press(screen.getByRole('button', { name: pairs[1]!.right }));
    expect(screen.getByRole('button', { name: 'Vérifier' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: pairs[1]!.left }));
    await fireEvent.press(screen.getByRole('button', { name: pairs[0]!.right }));
    await fireEvent.press(screen.getByRole('button', { name: 'Vérifier' }));
    expect(screen.getByText(/Pas tout à fait/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
    // Le brouillon est gardé : les deux paires sont toujours là.
    expect(screen.getAllByTestId('pair-badge-0')).toHaveLength(2);
    await fireEvent.press(screen.getByRole('button', { name: 'Vérifier' }));
    expect(screen.getByText(/Voici la bonne réponse/)).toBeOnTheScreen();
    expect(screen.getByTestId('correct-answer')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Continuer' }));
    // Question reposée en fin de leçon.
    expect(screen.getByText('Question revue')).toBeOnTheScreen();
  });

  it('remise en ordre : la réponse mélangée peut être corrigée puis validée', async () => {
    const step: Step = {
      type: 'order',
      id: 'o',
      prompt: 'Range',
      itemsInOrder: ['A1', 'B2'],
      explanation: '',
    };
    await play([step], 'order');
    // Deux éléments : le mélange les inverse toujours.
    expect(screen.getByLabelText('Position 1 : B2')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Descendre « B2 »' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Vérifier' }));
    expect(screen.getByText('Bien joué !', { exact: false })).toBeOnTheScreen();
  });
});

describe('Player : vidéo dans la langue du texte seulement', () => {
  const full = parseLessonContent({ title: 'T', objective: 'O', content: [{ title: 'Carte', body: 'Texte' }] })!;
  const video = (videoLang: 'fr' | 'ha'): Step => ({ type: 'video', id: 'v', youtubeId: 'OlHLuouQCP8', videoLang });
  const playedTypes = async (steps: Step[], id: string) => {
    await render(
      <QueryClientProvider client={new QueryClient()}>
        <Player moduleSlug="dev" courseId={id} lang="ha" body={full} bodyLang="ha" steps={steps} preview />
      </QueryClientProvider>,
    );
    return useLessonStore.getState().active?.session.steps.map((step) => step.type) ?? [];
  };

  it('écarte une vidéo française posée dans les étapes rédigées d’un texte haoussa', async () => {
    expect(await playedTypes([video('fr'), SAMPLE_STEPS.recap], 'video-fr')).not.toContain('video');
  });

  it('garde une vidéo haoussa sous un texte haoussa', async () => {
    expect(await playedTypes([video('ha'), SAMPLE_STEPS.recap], 'video-ha')).toContain('video');
  });
});

const tf = SAMPLE_STEPS.true_false;
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
/** Répond à la question vrai/faux affichée (la bonne réponse est « Faux »). */
async function answer(good: boolean) {
  await fireEvent.press(screen.getByRole('radio', { name: good ? 'Faux' : 'Vrai' }));
  await press('Vérifier');
}

describe('Player : fin de leçon', () => {
  it('double appui sur « Terminer la leçon » : une seule tentative, un seul écran de fin', async () => {
    (finishLesson as jest.Mock).mockReturnValue({} as LessonSummary);
    await play([SAMPLE_STEPS.recap], 'double');
    const cta = screen.getByTestId('lesson-cta');
    // Les deux appuis arrivent avant que React n'ait redessiné l'écran (téléphone lent).
    await act(async () => {
      void fireEvent.press(cta);
      void fireEvent.press(cta);
    });
    expect(finishLesson).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledTimes(1);
  });
});

describe('Player : « +2 XP » seulement s’ils seront crédités', () => {
  it('leçon rejouée : pas de gain promis', async () => {
    mockProgress.data = [{ moduleSlug: 'dev', courseId: 'replay', completedAt: '' }];
    await play([tf], 'replay');
    await answer(true);
    expect(screen.getByText(/Bien joué/)).toBeOnTheScreen();
    expect(screen.queryByTestId('xp-gain')).toBeNull();
  });

  it('progression jamais lue : rien plutôt qu’un chiffre faux', async () => {
    // Seule une autre leçon, en attente d'envoi, est connue.
    Object.assign(mockProgress, { data: [{ moduleSlug: 'dev', courseId: 'x', completedAt: '' }], dataUpdatedAt: 0 });
    await play([tf], 'unknown');
    await answer(true);
    expect(screen.queryByTestId('xp-gain')).toBeNull();
  });

  it('quiz déjà perdu : plus de gain promis', async () => {
    const quiz = (n: number): Step => ({
      type: 'mcq',
      id: `q${n}`,
      prompt: `Question ${n}`,
      options: [
        { key: 'a', text: 'Oui' },
        { key: 'b', text: 'Non' },
      ],
      answer: 'a',
      explanation: '',
    });
    const pick = async (key: string) => {
      await fireEvent.press(screen.getByTestId(`mcq-${key}`));
      await press('Vérifier');
    };
    await play([quiz(1), quiz(2)], 'lost');
    await pick('b');
    await press('Réessayer');
    await pick('b');
    await press('Continuer');
    // 1 bonne réponse sur 2 au mieux : moins de 70 %.
    await pick('a');
    expect(screen.getByText(/Bien joué/)).toBeOnTheScreen();
    expect(screen.queryByTestId('xp-gain')).toBeNull();
  });
});

describe('Player : question ratée deux fois', () => {
  const bar = () => screen.getByLabelText(/^Étape \d sur 2$/).props.accessibilityValue as { max: number; now: number };

  it('reposée avant le récap, et la barre ne change pas de longueur ni ne recule', async () => {
    await play([tf, SAMPLE_STEPS.recap], 'requeue');
    const seen = [bar()];
    await answer(false);
    await press('Réessayer');
    await answer(false);
    seen.push(bar());
    await press('Continuer');
    seen.push(bar());
    expect(screen.getByText('Question revue')).toBeOnTheScreen();
    await answer(true);
    await press('Continuer');
    seen.push(bar());
    expect(screen.getByText(/À retenir/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Terminer la leçon' })).toBeOnTheScreen();
    expect(seen).toEqual([0, 0, 0, 1].map((now) => ({ min: 0, max: 2, now })));
  });

  it('bonne réponse montrée sous l’exercice : l’écran défile jusqu’à elle', async () => {
    const scrollToEnd = jest.spyOn(ScrollView.prototype as { scrollToEnd: () => void }, 'scrollToEnd').mockClear();
    const step: Step = { type: 'order', id: 'o', prompt: 'Range', itemsInOrder: ['A1', 'B2'], explanation: '' };
    await play([step], 'scroll');
    await press('Vérifier');
    await press('Réessayer');
    expect(scrollToEnd).not.toHaveBeenCalled();
    await press('Vérifier');
    expect(screen.getByTestId('correct-answer')).toBeOnTheScreen();
    expect(scrollToEnd).toHaveBeenCalledTimes(1);
  });
});

describe('Player : leçon haoussa dans une app en français', () => {
  it('les titres prennent la police qui a les lettres haoussa', async () => {
    const step: Step = { type: 'explain', id: 'e', title: 'Ƙa’idar ɗalibai', body: 'Rubutu' };
    await render(
      <QueryClientProvider client={new QueryClient()}>
        <Player moduleSlug="dev" courseId="ha" lang="fr" body={body} bodyLang="ha" steps={[step]} stepsAsIs preview />
      </QueryClientProvider>,
    );
    expect(screen.getByText('Ƙa’idar ɗalibai').props.className).toContain('font-body-bold');
  });
});
