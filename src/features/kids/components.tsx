import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Card, Screen, Text, TextField } from '@/components/ui';

import { useGateFailures } from './gateStore';
import { isCorrectAnswer, makeChallenge, pauseLeft } from './parentGate';
import { useIsKidsMode } from './store';

/** Question réservée aux parents ; `onPass` est appelé après une bonne réponse. */
export function ParentGate({
  hint,
  submitLabel,
  onPass,
}: {
  hint?: string;
  submitLabel?: string;
  onPass: () => void;
}) {
  const { t } = useTranslation();
  const failures = useGateFailures((s) => s.failures);
  const [challenge, setChallenge] = useState(() => makeChallenge());
  const [answer, setAnswer] = useState('');
  const [wrong, setWrong] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const left = pauseLeft(failures, now);
  const paused = left > 0;

  useEffect(() => {
    if (!paused) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [paused]);

  const submit = () => {
    const at = Date.now();
    setNow(at);
    const gate = useGateFailures.getState();
    // L'heure affichée peut dater : on relit la pause au moment de répondre.
    if (pauseLeft(gate.failures, at) > 0) return;
    if (!isCorrectAnswer(challenge, answer)) {
      gate.fail(at);
      setWrong(true);
      setAnswer('');
      setChallenge(makeChallenge());
      return;
    }
    gate.reset();
    onPass();
  };

  return (
    <Card testID="kids-parent-gate" className="gap-3">
      <Text variant="h3">{t('kids.gate.title')}</Text>
      <Text variant="body" className="text-gray-600">
        {hint ?? t('kids.gate.actionHint')}
      </Text>
      <TextField
        testID="kids-gate-input"
        label={t('kids.gate.question', { a: challenge.a, b: challenge.b })}
        value={answer}
        onChangeText={(value) => {
          setAnswer(value);
          setWrong(false);
        }}
        keyboardType="number-pad"
        maxLength={4}
        editable={!paused}
        error={paused ? t('kids.gate.locked') : wrong ? t('kids.gate.wrong') : null}
      />
      {paused ? (
        <Text variant="meta" testID="kids-gate-pause">
          {t('kids.gate.retryIn', { seconds: Math.ceil(left / 1000) })}
        </Text>
      ) : null}
      <Button
        testID="kids-gate-submit"
        variant="secondary"
        label={submitLabel ?? t('common.continue')}
        disabled={paused || answer.trim() === ''}
        onPress={submit}
      />
    </Card>
  );
}

/**
 * Protège une action en mode Kids. `requireParent(action)` l'exécute tout de suite hors
 * mode Kids ; sinon `gate` contient la question, à afficher à la place de l'écran :
 *
 *   const { requireParent, gate } = useParentGate();
 *   if (gate) return gate;
 *
 * Pas de fenêtre modale : sur iOS, ouvrir le navigateur pendant qu'elle se ferme échoue.
 */
export function useParentGate(): { requireParent: (action: () => void) => void; gate: ReactNode } {
  const { t } = useTranslation();
  const kids = useIsKidsMode();
  const [pending, setPending] = useState<{ action: () => void } | null>(null);

  return {
    requireParent: (action) => (kids ? setPending({ action }) : action()),
    gate: pending ? (
      <Screen
        footer={
          <Button
            testID="kids-gate-cancel"
            variant="ghost"
            label={t('common.cancel')}
            onPress={() => setPending(null)}
          />
        }
      >
        <ParentGate
          onPass={() => {
            setPending(null);
            pending.action();
          }}
        />
      </Screen>
    ) : null,
  };
}
