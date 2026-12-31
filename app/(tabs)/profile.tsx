import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { SyncStatus } from '@/components/SyncStatus';
import { Avatar, Button, Card, ProgressBar, Text } from '@/components/ui';
import { countryLabel } from '@/features/auth/countries';
import { webAdminPath } from '@/features/auth/roles';
import { signOut } from '@/features/auth/service';
import { useAuth } from '@/features/auth/store';
import { useLearnerHome } from '@/features/gamification/api';
import { useParentGate } from '@/features/kids/components';
import { useIsKidsMode } from '@/features/kids/store';
import { levelProgress, type LearnerHome } from '@/features/gamification/model';
import { useProfile } from '@/features/profile/api';
import { isLanguage } from '@/i18n';
import { env } from '@/lib/env';
import { colors } from '@/theme/tokens';

export { PageError as ErrorBoundary } from '@/components/ErrorScreen';

/** E12 Profil : identité, niveau et statistiques, badges, langue, rôle, compte. */
export default function ProfileScreen() {
  const { t, i18n } = useTranslation();
  const role = useAuth((s) => s.role);
  const email = useAuth((s) => s.session?.user.email);
  const { data: profile, isLoading, isError, refetch } = useProfile();
  const home = useLearnerHome();
  const kids = useIsKidsMode();
  // Mode Kids : déconnexion et espace web demandent un parent (la suppression du compte aussi, sur son écran).
  const { requireParent, gate } = useParentGate();
  // Jusqu'à 3 s sur un réseau qui ne répond pas : le bouton le montre.
  const [leaving, setLeaving] = useState(false);
  const leave = () => {
    setLeaving(true);
    void signOut().finally(() => setLeaving(false));
  };
  const lang = isLanguage(i18n.language) ? i18n.language : 'fr';
  const adminPath = webAdminPath(role);
  const name = profile?.full_name || t('profile.noName');

  if (gate) return gate;

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['top']}>
      <ScrollView contentContainerClassName="gap-6 px-5 pb-10 pt-4">
        <Text variant="h1">{t('profile.title')}</Text>

        {isLoading ? (
          <ActivityIndicator color={colors.blue[500]} accessibilityLabel={t('common.loading')} />
        ) : isError ? (
          <Card className="gap-3">
            <Text variant="body">{t('common.error')}</Text>
            <Button variant="secondary" label={t('common.retry')} onPress={() => void refetch()} />
          </Card>
        ) : (
          <View className="flex-row items-center gap-4">
            <Avatar name={name} uri={profile?.avatar_url ?? undefined} size={64} />
            <View className="flex-1 gap-0.5">
              <Text variant="h2">{name}</Text>
              {profile?.country ? (
                <Text variant="body" className="text-gray-500">
                  {countryLabel(profile.country, lang, t('auth.fields.otherCountry'))}
                </Text>
              ) : null}
              {email ? <Text variant="meta">{email}</Text> : null}
            </View>
          </View>
        )}

        <SyncStatus showSynced />

        {home.data ? <ProgressStats home={home.data} /> : null}

        {adminPath && (
          <Card className="gap-3 border-blue-500 bg-blue-50">
            <Text variant="h3">{t(`profile.role.${role as 'platform_admin' | 'enterprise_admin'}`)}</Text>
            <Text variant="body" className="text-gray-700">
              {t('profile.admin.body')}
            </Text>
            <Button
              variant="secondary"
              label={t('profile.admin.open')}
              onPress={() =>
                requireParent(() => void WebBrowser.openBrowserAsync(`${env.webAppUrl}${adminPath}`))
              }
            />
          </Card>
        )}

        <View className="gap-2">
          <Text variant="eyebrow">{t('language.label')}</Text>
          <LanguageSwitcher />
        </View>

        <View className="gap-3">
          <Button
            variant="secondary"
            label={t('profile.edit')}
            onPress={() => router.push('/settings/profile')}
          />
          {kids ? null : (
            <Button
              testID="profile-invite"
              variant="secondary"
              label={t('share.invite')}
              onPress={() => router.push('/settings/invite')}
            />
          )}
          <Button
            testID="profile-settings"
            variant="secondary"
            label={t('settings.title')}
            onPress={() => router.push('/settings')}
          />
          <Button
            testID="profile-reminders"
            variant="secondary"
            label={t('reminders.title')}
            onPress={() => router.push('/settings/notifications')}
          />
          <Button
            variant="secondary"
            label={t('settings.goal.title')}
            onPress={() => router.push('/settings/goal')}
          />
          <Button
            testID="profile-certificates"
            variant="secondary"
            label={t('certificates.title')}
            onPress={() => router.push('/certificates')}
          />
          <Button
            testID="profile-scholarship"
            variant="secondary"
            label={t('scholarship.title')}
            onPress={() => router.push('/settings/scholarship')}
          />
          <Button
            variant="secondary"
            label={t('downloads.title')}
            onPress={() => router.push('/downloads')}
          />
          <Button
            testID="profile-sign-out"
            variant="secondary"
            label={t('profile.signOut')}
            loading={leaving}
            onPress={() => requireParent(leave)}
          />
          <Button
            variant="ghost"
            label={t('profile.deleteAccount')}
            className="mt-4"
            onPress={() => router.push('/settings/delete-account')}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** Niveau, XP, série et badges (RPC `karatou_get_learner_home`). */
function ProgressStats({ home }: { home: LearnerHome }) {
  const { t } = useTranslation();
  const toNext = Math.max(0, home.nextLevelXp - home.totalXp);
  return (
    <View className="gap-3">
      <Card className="gap-2">
        <View className="flex-row items-baseline justify-between">
          <Text variant="h3" testID="profile-level">
            {t('profile.level', { level: home.level })}
          </Text>
          <Text variant="label">{t('gamification.xp', { count: home.totalXp })}</Text>
        </View>
        <ProgressBar
          value={levelProgress(home)}
          tone="gold"
          accessibilityLabel={t('profile.toNextLevel', { xp: toNext, level: home.level + 1 })}
        />
        <Text variant="meta">{t('profile.toNextLevel', { xp: toNext, level: home.level + 1 })}</Text>
      </Card>
      <View className="flex-row gap-3">
        <StatTile
          label={t('profile.stats.streak')}
          value={t('gamification.streakDays', { count: home.streak.current })}
          onPress={() => router.push('/streak')}
        />
        <StatTile label={t('profile.stats.lessons')} value={String(home.lessonsCompleted)} />
      </View>
      <View className="flex-row gap-3">
        <StatTile
          label={t('profile.stats.longest')}
          value={t('gamification.streakDays', { count: home.streak.longest })}
        />
        <StatTile
          label={t('profile.stats.badges')}
          value={`${home.badges.earned}/${home.badges.total}`}
          onPress={() => router.push('/badges')}
          testID="profile-badges"
        />
      </View>
    </View>
  );
}

function StatTile({
  label,
  value,
  onPress,
  testID,
}: {
  label: string;
  value: string;
  onPress?: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessible
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={`${label}, ${value}`}
      // Une simple valeur n'est pas un bouton « désactivé » pour le lecteur d'écran.
      accessibilityState={{ disabled: false }}
      disabled={!onPress}
      onPress={onPress}
      className="min-h-[72px] flex-1 justify-center gap-1 rounded-lg border-2 border-gray-200 bg-white p-3"
    >
      <Text variant="eyebrow">{label}</Text>
      <Text variant="h3">{value}</Text>
    </Pressable>
  );
}
