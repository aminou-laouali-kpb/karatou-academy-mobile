import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar, Button, Card, Chip, ProgressBar, Text, cn } from '@/components/ui';
import { useLearnerHome } from '@/features/gamification/api';
import { useLeague, useMyOrganizations, useOrgLeaderboard } from '@/features/league/api';
import { LEAGUE_UNLOCK_LESSONS, type LeagueMember, tierKey, timeLeft } from '@/features/league/model';
import { track } from '@/lib/analytics';
import { colors } from '@/theme/tokens';

const TIER_COLORS = ['#B7793E', '#9CA3AF', colors.gold[500], '#2563EB', '#06B6D4'] as const;

/** E11 Ligue : classement de la semaine, zones de promotion et de relégation, onglet Organisation. */
export default function LeagueScreen() {
  const { t } = useTranslation();
  const league = useLeague();
  const orgs = useMyOrganizations();
  const [tab, setTab] = useState<string>('league');
  const orgId = tab === 'league' ? null : tab;

  useEffect(() => track('league_viewed'), []);

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['top']}>
      <ScrollView
        contentContainerClassName="gap-5 px-5 pb-10 pt-4"
        refreshControl={
          <RefreshControl refreshing={league.isRefetching} onRefresh={() => void league.refetch()} />
        }
      >
        <Text variant="h1">{t('tabs.league')}</Text>
        {orgs.data?.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
            <Chip label={t('league.weekTab')} selected={tab === 'league'} onPress={() => setTab('league')} />
            {orgs.data.map((o) => (
              <Chip key={o.id} label={o.name} selected={tab === o.id} onPress={() => setTab(o.id)} />
            ))}
          </ScrollView>
        ) : null}
        {orgId ? <OrgBoard orgId={orgId} /> : <WeeklyLeague league={league} />}
      </ScrollView>
    </SafeAreaView>
  );
}

function WeeklyLeague({ league }: { league: ReturnType<typeof useLeague> }) {
  const { t } = useTranslation();
  const home = useLearnerHome();
  const { data, isPending, isError, refetch } = league;

  if (isPending) return <ActivityIndicator color={colors.blue[500]} accessibilityLabel={t('common.loading')} />;
  if (isError || !data)
    return (
      <Card className="gap-3">
        <Text variant="body">{t('common.error')}</Text>
        <Button variant="secondary" label={t('common.retry')} onPress={() => void refetch()} />
      </Card>
    );

  if (!data.unlocked) {
    const done = Math.min(LEAGUE_UNLOCK_LESSONS, home.data?.lessonsCompleted ?? 0);
    return (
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
      </Card>
    );
  }

  const left = timeLeft(data.endsAt, new Date());
  const tierColor = TIER_COLORS[Math.min(5, data.tier) - 1];

  return (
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
        <>
          <Text variant="meta">
            {data.zonesActive ? t('league.zonesHelp') : t('league.smallGroup')}
          </Text>
          <Ranking members={data.members} zones={data.zonesActive} />
        </>
      )}
    </View>
  );
}

function OrgBoard({ orgId }: { orgId: string }) {
  const { t } = useTranslation();
  const board = useOrgLeaderboard(orgId);
  if (board.isPending) return <ActivityIndicator color={colors.blue[500]} accessibilityLabel={t('common.loading')} />;
  if (board.isError || !board.data)
    return (
      <Card className="gap-3">
        <Text variant="body">{t('common.error')}</Text>
        <Button variant="secondary" label={t('common.retry')} onPress={() => void board.refetch()} />
      </Card>
    );
  return (
    <View className="gap-3">
      <Text variant="meta">{t('league.orgHelp')}</Text>
      <Ranking members={board.data} zones={false} />
    </View>
  );
}

function Ranking({ members, zones }: { members: LeagueMember[]; zones: boolean }) {
  const { t } = useTranslation();
  const lastPromoted = zones ? members.filter((m) => m.zone === 'promotion').at(-1)?.rank : undefined;
  const firstDemoted = zones ? members.find((m) => m.zone === 'demotion')?.rank : undefined;
  return (
    <Card className="gap-0 px-0 py-1">
      {members.map((m) => (
        <View key={m.rank}>
          {m.rank === firstDemoted ? <ZoneLine label={t('league.demotionZone')} color={colors.red[500]} /> : null}
          <Row member={m} zones={zones} />
          {m.rank === lastPromoted ? <ZoneLine label={t('league.promotionZone')} color={colors.emerald[500]} /> : null}
        </View>
      ))}
    </Card>
  );
}

function ZoneLine({ label, color }: { label: string; color: string }) {
  return (
    <View className="flex-row items-center gap-2 px-4 py-1" importantForAccessibility="no-hide-descendants">
      <View className="h-px flex-1" style={{ backgroundColor: color }} />
      <Text variant="meta" style={{ color }}>
        {label}
      </Text>
      <View className="h-px flex-1" style={{ backgroundColor: color }} />
    </View>
  );
}

function Row({ member: m, zones }: { member: LeagueMember; zones: boolean }) {
  const { t } = useTranslation();
  const name = m.isMe ? t('league.you') : (m.displayName ?? t('league.hidden'));
  const zoneText = zones && m.zone !== 'stay' ? t(`league.zone.${m.zone}`) : '';
  const rankColor =
    zones && m.zone === 'promotion' ? 'text-emerald-700' : zones && m.zone === 'demotion' ? 'text-red-700' : 'text-gray-700';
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
        {m.country ? <Text variant="meta">{m.country}</Text> : null}
      </View>
      <Text variant="label">{t('league.xp', { xp: m.weeklyXp })}</Text>
    </View>
  );
}
