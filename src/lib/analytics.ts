import PostHog from 'posthog-react-native';

import { env } from './env';

/**
 * Analytics produit (PostHog, cloud UE). Désactivé si la clé est absente :
 * toutes les fonctions deviennent alors des no-op.
 */
export const posthog: PostHog | null = env.posthogKey
  ? new PostHog(env.posthogKey, {
      host: env.posthogHost,
      captureAppLifecycleEvents: true,
      disabled: __DEV__,
    })
  : null;

/** Événements v1 (fiche §9). Étendre ce type à chaque nouvel événement. */
export type AnalyticsEvent =
  | 'onboarding_step_completed'
  | 'signup_completed'
  | 'lesson_started'
  | 'step_answered'
  | 'lesson_completed'
  | 'lesson_abandoned'
  | 'streak_extended'
  | 'streak_broken'
  | 'daily_goal_reached'
  | 'quest_completed'
  | 'badge_earned'
  | 'league_viewed'
  | 'certificate_issued'
  | 'certificate_shared'
  | 'module_downloaded'
  | 'review_session_completed'
  | 'scholarship_redeemed'
  | 'reminder_opened'
  | 'catalog_filtered'
  | 'catalog_section_opened'
  | 'catalog_tab_changed'
  | 'track_opened'
  | 'track_premium_seen'
  | 'track_followed'
  | 'track_unfollowed'
  | 'track_notify_me'
  | 'course_shared'
  | 'invite_shared'
  | 'referral_claimed'
  | 'kids_mode_enabled'
  | 'kids_mode_disabled'
  | 'zarma_pilot_opened'
  | 'zarma_pilot_completed';

export function track(event: AnalyticsEvent, properties?: Record<string, string | number | boolean>) {
  posthog?.capture(event, properties);
}
