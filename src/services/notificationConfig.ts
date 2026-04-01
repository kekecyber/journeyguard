/**
 * =====================================================================
 * JOURNEYGUARD — NOTIFICATION & FOREGROUND SERVICE (USER CUSTOMIZATION)
 * =====================================================================
 * After your first native build, edit THIS FILE to change how the ongoing
 * recording notification looks and reads. Keep wording honest (never impersonate
 * system dialogs like "battery optimization").
 *
 * Tip: For a more discreet appearance, lower importance in bootstrap (Android),
 * shorten the title/body, and use a subdued accent color.
 */

/** Android notification channel id (stable — changing stranding old channels). */
export const NOTIFICATION_CHANNEL_ID = 'journeyguard_recording';

/** Shown in system Settings ▸ Apps ▸ JourneyGuard ▸ Notifications channel list. */
export const NOTIFICATION_CHANNEL_NAME = 'Safety recording';

/** Channel description — user-visible in some OEM settings screens. */
export const NOTIFICATION_CHANNEL_DESCRIPTION =
  'Shown while JourneyGuard is actively recording audio you started explicitly.';

/**
 * Ongoing foreground notification (Android 10–14+ microphone foreground service).
 * This is honest, non-deceptive copy required while mic capture runs in background.
 */
export const ANDROID_FOREGROUND_NOTIFICATION_TITLE =
  'JourneyGuard • Safety Recording Active';

export const ANDROID_FOREGROUND_NOTIFICATION_BODY =
  'Recording audio for personal safety. Tap to open.';

/** Small circular color on the notification (ARGB hex without # optional per Notifee). */
export const NOTIFICATION_ACCENT_COLOR = '#2d6a4f';

/** Notification icon name in android/app/src/main/res/drawable (optional future). */
