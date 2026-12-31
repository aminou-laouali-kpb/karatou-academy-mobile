import Ionicons from '@expo/vector-icons/Ionicons';
import { useNetInfo } from '@react-native-community/netinfo';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, useWindowDimensions, View } from 'react-native';
import YoutubePlayer, { type YoutubeIframeRef } from 'react-native-youtube-iframe';

import { Text } from '@/components/ui';
import { VIDEO_MB_PER_MINUTE, videoAccess, videoDataMb } from '@/features/downloads/logic';
import { useDownloads } from '@/features/downloads/store';
import type { Language } from '@/i18n';
import { isVideoWatched } from '@/lesson-engine';
import { useIsOffline } from '@/lib/network';
import { colors } from '@/theme/tokens';

import { youtubeId } from '../localize';
import { useVideoOrientation } from '../useVideoOrientation';

/**
 * Vidéo d'introduction du module. Sobre en data (fiche §1.4) : rien n'est chargé
 * (ni lecteur ni miniature) tant que l'apprenant n'appuie pas, et pas d'autoplay.
 * Avec le réglage « Vidéos en Wi-Fi uniquement », rien ne se lance sur les données mobiles.
 */
export function IntroVideo({
  url,
  videoLang,
  userLang,
  label,
  onWatched,
}: {
  url: string;
  videoLang: Language;
  userLang: Language;
  /** Titre au-dessus du lecteur ; « Vidéo d'introduction » par défaut. */
  label?: string;
  /** Appelé une fois, quand la lecture atteint 80 % de la vidéo (bonus de leçon). */
  onWatched?: () => void;
}) {
  const { t } = useTranslation();
  const window = useWindowDimensions();
  // Le petit côté : en plein écran paysage, le lecteur gardé dessous ne doit pas changer de taille.
  const width = Math.min(window.width, window.height);
  const onFullScreenChange = useVideoOrientation();
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const player = useRef<YoutubeIframeRef>(null);
  const reported = useRef(false);
  const report = useRef(onWatched);
  useEffect(() => {
    report.current = onWatched;
  }, [onWatched]);

  // Pendant la lecture, on relève la position toutes les 3 s (aucune donnée réseau en plus).
  useEffect(() => {
    if (!playing || !report.current || reported.current) return;
    const timer = setInterval(() => {
      const ref = player.current;
      if (!ref) return;
      void Promise.all([ref.getCurrentTime(), ref.getDuration()])
        .then(([position, duration]) => {
          if (reported.current || !isVideoWatched(position, duration)) return;
          reported.current = true;
          report.current?.();
        })
        .catch(() => undefined);
    }, 3000);
    return () => clearInterval(timer);
  }, [playing]);
  // Durée lue dans le lecteur déjà chargé (aucune donnée en plus) : coût réel de cette vidéo.
  const [seconds, setSeconds] = useState<number | null>(null);
  useEffect(() => {
    if (!playing || seconds !== null) return;
    void player.current
      ?.getDuration()
      .then((d) => setSeconds(d > 0 ? d : null))
      .catch(() => undefined);
  }, [playing, seconds]);
  const cost = seconds === null ? null : videoDataMb(seconds);
  const offline = useIsOffline();
  const wifiOnly = useDownloads((s) => s.videosWifiOnly);
  const { type: connectionType } = useNetInfo();
  // « Lire quand même » : l'apprenant accepte, pour cette vidéo, d'utiliser ses données mobiles.
  const [allowCellular, setAllowCellular] = useState(false);
  const access = videoAccess({ offline, wifiOnly: wifiOnly && !allowCellular, connectionType });
  const id = youtubeId(url);
  if (!id) return null;
  const height = Math.round(((width - 40) * 9) / 16);

  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <Text variant="eyebrow">{label ?? t('module.introVideo')}</Text>
        {videoLang !== userLang && (
          <View className="rounded-full bg-gray-100 px-2 py-0.5">
            <Text variant="meta">{t('module.videoLang', { language: t(`language.${videoLang}`) })}</Text>
          </View>
        )}
      </View>
      {open ? (
        <View className="overflow-hidden rounded-lg bg-black" style={{ height }}>
          <YoutubePlayer
            ref={player}
            height={height}
            videoId={id}
            play
            onFullScreenChange={onFullScreenChange}
            onChangeState={(state: string) => {
              setPlaying(state === 'playing');
              if (state === 'ended' && !reported.current) {
                reported.current = true;
                report.current?.();
              }
            }}
            initialPlayerParams={{ rel: false, modestbranding: true }}
          />
        </View>
      ) : null}
      {open && cost ? (
        <Text testID="intro-video-cost" variant="meta">
          {t('module.videoCost', cost)}
        </Text>
      ) : null}
      {open ? null : (
        <Pressable
          testID="intro-video-play"
          accessibilityRole="button"
          accessibilityLabel={access === 'wifiOnly' ? t('downloads.playAnyway') : t('module.playVideo')}
          accessibilityHint={access === 'wifiOnly' ? t('downloads.videoBlocked') : undefined}
          accessibilityState={{ disabled: access === 'offline' }}
          disabled={access === 'offline'}
          onPress={() => {
            // Sur données mobiles avec « Wi-Fi uniquement », le 1er appui confirme, puis le lecteur se charge.
            if (access === 'wifiOnly') setAllowCellular(true);
            setOpen(true);
          }}
          className="items-center justify-center gap-2 rounded-lg bg-blue-900 px-6"
          style={{ height }}
        >
          <View className="h-16 w-16 items-center justify-center rounded-full bg-white/15">
            <Ionicons
              name={access === 'offline' ? 'cloud-offline-outline' : access === 'wifiOnly' ? 'wifi' : 'play'}
              size={34}
              color={colors.white}
            />
          </View>
          <Text variant="meta" className="text-center text-blue-100">
            {access === 'offline'
              ? t('common.offline')
              : access === 'wifiOnly'
                ? t('downloads.videoBlocked')
                : t('module.videoData', VIDEO_MB_PER_MINUTE)}
          </Text>
          {access === 'wifiOnly' ? (
            <Text variant="label" className="text-center text-white underline">
              {t('downloads.playAnyway')}
            </Text>
          ) : null}
        </Pressable>
      )}
    </View>
  );
}
