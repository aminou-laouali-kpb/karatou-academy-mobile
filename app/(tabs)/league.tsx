import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router } from 'expo-router';
import type { TFunction } from 'i18next';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PendingState } from '@/components/PendingState';
import { Avatar, Button, Card, Chip, ProgressBar, Text, cn } from '@/components/ui';
import { countryLabel } from '@/features/auth/countries';
import { useLearnerHome } from '@/features/gamification/api';
import { useIsKidsMode } from '@/features/kids/store';
import { useLeague, useMyOrganizations, useOrgLeaderboard } from '@/features/league/api';
import { LEAGUE_UNLOCK_LESSONS, type LeagueMember, tierKey, timeLeft } from '@/features/league/model';
import { formatLocale } from '@/i18n/format';
import { track } from '@/lib/analytics';
import { colors } from '@/theme/tokens';

export { PageError as ErrorBoundary } from '@/components/ErrorScreen';

const TIER_COLORS = ['#B7793E', '#9CA3AF', colors.gold[500], '#2563EB', '#06B6D4'] as const;
const NO_MEMBERS: LeagueMember[] = [];

/** Ce qu'affiche l'onglet choisi : un bloc d'en-tête, puis le classement (virtualisé). */
type Board = { body: ReactNode; members: LeagueMember[]; zones: boolean };

/**
 * E11 Ligue : classement de la semaine, zones de promotion et de relégation, onglet Organisation.
 * Le classement est une FlatList (un classement d'organisation peut compter des centaines de
 * membres) : seules les lignes visibles sont montées, ce qui ménage les Android d'entrée de gamme.
 */
export default function LeagueScreen() {
  // Mode Kids : pas de ligue (l'onglet est masqué ; ceci couvre les liens profonds).
  if (useIsKidsMode()) return <Redirect href="/home" />;
  return <LeagueBoard />;
}

function LeagueBoard() {
  const { t } = useTranslation();
  const league = useLeague();
  const orgs = useMyOrganizations();
  const home = useLearnerHome();
  const [tab, setTab] = useState<string>('league');
  const orgId = tab === 'league' ? null : tab;
  const org = useOrgLeaderboard(orgId);

  useEffect(() => track('league_viewed'), []);

  const board = orgId ? orgBoard(org, t) : weeklyBoard(league, home.data?.lessonsCompleted ?? 0, t);
  const { members, zones } = board;
  const lastPromoted = zones ? members.filter((m) => m.zone === 'promotion').at(-1)?.rank : undefined;
  const firstDemoted = zones ? members.find((m) => m.zone === 'demotion')?.rank : undefined;

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['top']}>
      <FlatList
        data={members}
        keyExtractor={(m) => String(m.rank)}
        contentContainerClassName="px-5 pb-10 pt-4"
        initialNumToRender={12}
        maxToRenderPerBatch={10}
        windowSize={7}
        refreshing={orgId ? org.isRefetching : league.isRefetching}
        onRefresh={() => void (orgId ? org.refetch() : league.refetch())}
        ListHeaderComponent={
          <View className={cn('gap-5', members.length > 0 && 'pb-3')}>
            <Text variant="h1">{t('tabs.league')}</Text>
            {orgs.data?.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
                <Chip
                  label={t('league.weekTab')}
                  selected={tab === 'league'}
                  onPress={() => setTab('league')}
                />
                {orgs.data.map((o) => (
                  <Chip key={o.id} label={o.name} selected={tab === o.id} onPress={() => setTab(o.id)} />
                ))}
              </ScrollView>
            ) : null}
            {board.body}
          </View>
        }
        renderItem={({ item: m, index }) => (
          <View
            className={cn(
              'border-x border-gray-200 bg-white',
              index === 0 && 'rounded-t-lg border-t pt-1',
              index === members.length - 1 && 'rounded-b-lg border-b pb-1',
            )}
          >
            {m.rank === firstDemoted ? <ZoneLine label={t('league.demotionZone')} tone="red" /> : null}
            <Row member={m} zones={zones} />
            {m.rank === lastPromoted ? <ZoneLine label={t('league.promotionZone')} tone="emerald" /> : null}
          </View>
        )}
      />
    </SafeAreaView>
  );
}

function weeklyBoard(league: ReturnType<typeof useLeague>, lessonsCompleted: number, t: TFunction): Board {
  const only = (body: ReactNode): Board => ({ body, members: NO_MEMBERS, zones: false });
  const { data } = league;

  if (!data) return only(<PendingState query={league} />);

  if (!data.unlocked) {
    const done = Math.min(LEAGUE_UNLOCK_LESSONS, lessonsCompleted);
    return only(
      <Card className="items-center gap-3 py-8" testID="league-locked">
        <Ionicons name="lock-closed" size={48} color={colors.gray[400]} />
        <Text variant="h2" className="text-center">
          {t('league.lockedTitle')}
        </Text>
        <Text variant="body" className="text-center text-gray-600">
          {t('league.lockedBody', { count: LEAGUE_UNLOCK_LESSONS })}
        </Text>
        <View className="w-full gap-1">
          <ProgressBar value={done / LEAGUE_UNLOCK_LESSONS} />
          <Text variant="meta" className="text-center">
            {t('league.lockedProgress', { done, total: LEAGUE_UNLOCK_LESSONS })}
          </Text>
        </View>
        <Button label={t('league.startLesson')} onPress={() => router.push('/learn')} />
      </Card>,
    );
  }

  const left = timeLeft(data.endsAt, new Date());
  const tierColor = TIER_COLORS[Math.min(5, data.tier) - 1];

  return {
    members: data.joined ? data.members : NO_MEMBERS,
    zones: data.joined && data.zonesActive,
    body: (
      <View className="gap-4">
        <Card className="flex-row items-center gap-3">
          <Ionicons name="shield" size={44} color={tierColor} />
          <View className="flex-1 gap-1">
            <Text variant="h2">{t(`league.tiers.${tierKey(data.tier)}`)}</Text>
            {left ? (
              <Text variant="meta">{t('league.endsIn', { days: left.days, hours: left.hours })}</Text>
            ) : null}
          </View>
        </Card>

        {!data.joined ? (
          <Card className="gap-3">
            <Text variant="body">{t('league.notJoined')}</Text>
            <Button label={t('league.startLesson')} onPress={() => router.push('/learn')} />
          </Card>
        ) : (
          <Text variant="meta">{data.zonesActive ? t('league.zonesHelp') : t('league.smallGroup')}</Text>
        )}
      </View>
    ),
  };
}

function orgBoard(board: ReturnType<typeof useOrgLeaderboard>, t: TFunction): Board {
  if (!board.data) return { body: <PendingState query={board} />, members: NO_MEMBERS, zones: false };
  return { body: <Text variant="meta">{t('league.orgHelp')}</Text>, members: board.data, zones: false };
}

function ZoneLine({ label, tone }: { label: string; tone: 'red' | 'emerald' }) {
  const line = { backgroundColor: colors[tone][500] };
  return (
    <View className="flex-row items-center gap-2 px-4 py-1" importantForAccessibility="no-hide-descendants">
      <View className="h-px flex-1" style={line} />
      {/* Texte en teinte 700 : la 500 des traits n'est pas assez contrastée sur blanc. */}
      <Text variant="meta" className={tone === 'red' ? 'text-red-700' : 'text-emerald-700'}>
        {label}
      </Text>
      <View className="h-px flex-1" style={line} />
    </View>
  );
}

function Row({ member: m, zones }: { member: LeagueMember; zones: boolean }) {
  const { t, i18n } = useTranslation();
  const name = m.isMe ? t('league.you') : (m.displayName ?? t('league.hidden'));
  const zoneText = zones && m.zone !== 'stay' ? t(`league.zone.${m.zone}`) : '';
  const rankColor =
    zones && m.zone === 'promotion'
      ? 'text-emerald-700'
      : zones && m.zone === 'demotion'
        ? 'text-red-700'
        : 'text-gray-700';
  return (
    <View
      testID={m.isMe ? 'league-me' : undefined}
      accessible
      accessibilityLabel={[t('league.rowLabel', { rank: m.rank, name, xp: m.weeklyXp }), zoneText]
        .filter(Boolean)
        .join('. ')}
      className={cn('min-h-[56px] flex-row items-center gap-3 px-4 py-2', m.isMe && 'bg-blue-50')}
    >
      <Text variant="label" className={cn('w-7 text-center', rankColor)}>
        {m.rank}
      </Text>
      <Avatar name={m.displayName ?? '?'} uri={m.avatarUrl} size={36} />
      <View className="flex-1">
        <Text variant="label" numberOfLines={1} className={m.isMe ? 'text-blue-700' : undefined}>
          {name}
        </Text>
        {m.country ? (
          <Text variant="meta">
            {countryLabel(m.country, formatLocale(i18n.language), t('auth.fields.otherCountry'))}
          </Text>
        ) : null}
      </View>
      <Text variant="label">{t('league.xp', { xp: m.weeklyXp })}</Text>
    </View>
  );
}
