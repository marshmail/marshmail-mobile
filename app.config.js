const { existsSync } = require("node:fs");
const { resolve } = require("node:path");

/*
 * App config (read by `expo start`, `expo export`, `expo prebuild`). Push notifications need two
 * values of the publisher's own Firebase and Expo projects, passed as environment variables so no
 * credentials live in the repository (README, "Push notifications"):
 *
 * - MARSHMAIL_GOOGLE_SERVICES_JSON: path to google-services.json (Firebase Cloud Messaging on Android),
 * - MARSHMAIL_EAS_PROJECT_ID: the Expo project id that Expo push tokens are issued for.
 *
 * Without them the app builds and runs as before; the notifications setting says the build has no
 * push configuration (src/features/push/config.ts reads `extra`).
 */
/** @param {string} name */
function env(name) {
  return process.env[name]?.trim() || undefined;
}

function googleServicesFile() {
  const value = env("MARSHMAIL_GOOGLE_SERVICES_JSON");
  if (!value) return undefined;
  const file = resolve(value);
  if (!existsSync(file)) {
    throw new Error(`MARSHMAIL_GOOGLE_SERVICES_JSON points to a missing file: ${file}`);
  }
  return file;
}

const googleServices = googleServicesFile();
const projectId = env("MARSHMAIL_EAS_PROJECT_ID");

/** @type {import("expo/config").ExpoConfig} */
const config = {
  name: "Marshmail",
  slug: "marshmail-mobile",
  version: "0.1.0",
  scheme: "marshmail",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  ios: {
    supportsTablet: true,
    bundleIdentifier: "dev.marshmail.mobile",
  },
  android: {
    package: "dev.marshmail.mobile",
    // Google Play accepts an upload only with a higher versionCode than every earlier one: bump it
    // for each bundle sent to Play (README, "Building for production").
    versionCode: 1,
    // Permissions that the template or libraries declare but no feature of the app uses (README,
    // "Android permissions"). Attachments come from the system document and photo pickers, which
    // need no storage or camera permission; push uses FCM only (no local schedules, no badges).
    blockedPermissions: [
      "android.permission.CAMERA",
      "android.permission.RECORD_AUDIO",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.USE_BIOMETRIC",
      "android.permission.USE_FINGERPRINT",
      "android.permission.RECEIVE_BOOT_COMPLETED",
      "com.google.android.gms.permission.AD_ID",
      "com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE",
      // launcher badges (ShortcutBadger in expo-notifications); the app never sets a badge
      "android.permission.READ_APP_BADGE",
      "com.anddoes.launcher.permission.UPDATE_COUNT",
      "com.htc.launcher.permission.READ_SETTINGS",
      "com.htc.launcher.permission.UPDATE_SHORTCUT",
      "com.huawei.android.launcher.permission.CHANGE_BADGE",
      "com.huawei.android.launcher.permission.READ_SETTINGS",
      "com.huawei.android.launcher.permission.WRITE_SETTINGS",
      "com.majeur.launcher.permission.UPDATE_BADGE",
      "com.oppo.launcher.permission.READ_SETTINGS",
      "com.oppo.launcher.permission.WRITE_SETTINGS",
      "com.sec.android.provider.badge.permission.READ",
      "com.sec.android.provider.badge.permission.WRITE",
      "com.sonyericsson.home.permission.BROADCAST_BADGE",
      "com.sonymobile.home.permission.PROVIDER_INSERT_BADGE",
      "me.everything.badger.permission.BADGE_COUNT_READ",
      "me.everything.badger.permission.BADGE_COUNT_WRITE",
    ],
    adaptiveIcon: {
      backgroundColor: "#FFFFFF",
      foregroundImage: "./assets/android-icon-foreground.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    predictiveBackGestureEnabled: false,
    ...(googleServices && { googleServicesFile: googleServices }),
  },
  web: {
    favicon: "./assets/favicon.png",
  },
  plugins: [
    "expo-router",
    "expo-secure-store",
    "expo-sharing",
    "expo-web-browser",
    "@react-native-community/datetimepicker",
    [
      "expo-notifications",
      {
        // Small status-bar icon (alpha only) and its tint; the server always names the channel.
        icon: "./assets/android-icon-monochrome.png",
        color: "#C5221F",
        defaultChannel: "mail",
      },
    ],
  ],
  extra: {
    ...(projectId && { eas: { projectId } }),
    // Whether this Android build carries a Firebase configuration (FCM delivers Expo pushes).
    push: { fcm: !!googleServices },
  },
};

module.exports = config;
