import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Player } from '@/components/lesson/LessonPlayer';
import { Button, Text } from '@/components/ui';
import { ZARMA_PILOT, zarmaPilotBody } from '@/features/pilot/zarma';
import { track } from '@/lib/analytics';

/**
 * Leçon pilote en zarma : le lecteur habituel, avec un texte embarqué et la voix
 * Namu AI. Rien n'est envoyé au serveur ; la fin de leçon ne compte ni XP ni progression.
 */
export default function ZarmaPilotScreen() {
  const { t } = useTranslation();
  const [done, setDone] = useState(false);
  const body = zarmaPilotBody();
  if (!body) return null;

  if (done) {
    return (
      <SafeAreaView className="flex-1 bg-white">
        <View testID="zarma-pilot-done" className="flex-1 justify-center gap-4 px-6">
          <Text variant="h1" className="text-center">
            {t('zarmaPilot.doneTitle')}
          </Text>
          <Text variant="body" className="text-center text-gray-700">
            {t('zarmaPilot.doneBody')}
          </Text>
          <Button testID="zarma-pilot-back" label={t('zarmaPilot.back')} onPress={() => router.back()} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <Player
      moduleSlug={ZARMA_PILOT.moduleSlug}
      courseId={ZARMA_PILOT.courseId}
      // Le zarma n'est pas une langue de la base : la session est rangée sous « fr ».
      lang="fr"
      body={body}
      bodyLang="fr"
      speechLang={ZARMA_PILOT.speechLang}
      preview
      onFinished={() => {
        track('zarma_pilot_completed');
        setDone(true);
      }}
    />
  );
}
