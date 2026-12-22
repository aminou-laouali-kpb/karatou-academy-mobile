import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { SettingSwitch } from '@/components/SettingSwitch';
import { Screen, Text } from '@/components/ui';
import { useDownloads } from '@/features/downloads/store';
import { useParentGate } from '@/features/kids/components';
import { useIsKidsMode } from '@/features/kids/store';
import { useLeaderboardVisibility, useSetLeaderboardVisibility } from '@/features/gamification/api';
import { useReminderPrefs } from '@/features/reminders/hooks';
import { LEGAL } from '@/lib/legal';
import { useIsOffline } from '@/lib/network';
import { colors } from '@/theme/tokens';

/** E15 Paramètres : rappels, classements, vidéos, téléchargements, pages légales. */
export default function SettingsScreen() {
  const { t } = useTranslation();
  const offline = useIsOffline();
  const reminders = useReminderPrefs();
  const visibility = useLeaderboardVisibility();
  const setVisibility = useSetLeaderboardVisibility();
  const wifiOnly = useDownloads((s) => s.videosWifiOnly);
  const setWifiOnly = useDownloads((s) => s.setVideosWifiOnly);
  const kids = useIsKidsMode();
  // En mode Kids, l'apprenant reste hors des classements : l'interrupteur est verrouillé.
  const hidden = kids || visibility.data === false;
  // Le navigateur sort de l'app : en mode Kids, un parent répond d'abord.
  const { requireParent, gate } = useParentGate();
  const openPage = (url: string) => requireParent(() => void WebBrowser.openBrowserAsync(url));

  if (gate) return gate;

  return (
    <Screen back>
      <Text variant="h1">{t('settings.title')}</Text>

      <View className="gap-3">
        <Text variant="eyebrow">{t('settings.sections.learning')}</Text>
        <LinkRow
          testID="settings-reminders"
          label={t('reminders.title')}
          value={reminders.enabled ? t('onboarding.reminder.at', { time: reminders.time }) : t('reminders.off')}
          href="/settings/notifications"
        />
        <LinkRow label={t('settings.goal.title')} href="/settings/goal" />
        <LinkRow
          testID="settings-kids"
          label={t('kids.title')}
          value={kids ? t('kids.on') : t('kids.off')}
          href="/settings/kids"
        />
      </View>

      <View className="gap-3">
        <Text variant="eyebrow">{t('settings.sections.privacy')}</Text>
        <SettingSwitch
          testID="settings-hide-leaderboards"
          label={t('settings.hideFromLeaderboards')}
          hint={
            kids
              ? t('kids.leaderboardsLocked')
              : offline
                ? t('settings.offlineHint')
                : t('settings.hideFromLeaderboardsHint')
          }
          value={hidden}
          disabled={kids || offline || visibility.isLoading || setVisibility.isPending}
          onValueChange={(hide) => setVisibility.mutate(!hide)}
        />
        {setVisibility.isError ? (
          <Text variant="meta" className="text-red-700">
            {t('common.error')}
          </Text>
        ) : null}
      </View>

      <View className="gap-3">
        <Text variant="eyebrow">{t('settings.sections.data')}</Text>
        <SettingSwitch
          testID="settings-wifi-only"
          label={t('downloads.wifiOnly')}
          hint={t('downloads.wifiOnlyHint')}
          value={wifiOnly}
          onValueChange={setWifiOnly}
        />
        <LinkRow label={t('downloads.title')} href="/downloads" />
      </View>

      <View className="gap-3">
        <Text variant="eyebrow">{t('settings.sections.legal')}</Text>
        <LinkRow
          testID="settings-terms"
          label={t('settings.terms')}
          external
          onPress={() => openPage(LEGAL.terms)}
        />
        <LinkRow
          testID="settings-privacy"
          label={t('settings.privacy')}
          external
          onPress={() => openPage(LEGAL.privacy)}
        />
        <Text variant="meta" testID="settings-powered-by">
          {t('language.poweredBy')}
        </Text>
      </View>
    </Screen>
  );
}

function LinkRow({
  label,
  value,
  href,
  onPress,
  external,
  testID,
}: {
  label: string;
  value?: string;
  href?: Href;
  onPress?: () => void;
  external?: boolean;
  testID?: string;
}) {
  const { t } = useTranslation();
  return (
    <Pressable
      testID={testID}
      accessibilityRole={external ? 'link' : 'button'}
      accessibilityLabel={value ? `${label}, ${value}` : label}
      accessibilityHint={external ? t('settings.opensBrowser') : undefined}
      onPress={onPress ?? (() => href && router.push(href))}
      className="min-h-[56px] flex-row items-center gap-3 rounded-lg border-2 border-gray-200 bg-white px-4 py-3"
    >
      <View className="flex-1 gap-0.5">
        <Text variant="label">{label}</Text>
        {value ? <Text variant="meta">{value}</Text> : null}
      </View>
      <Ionicons name={external ? 'open-outline' : 'chevron-forward'} size={20} color={colors.gray[500]} />
    </Pressable>
  );
}
