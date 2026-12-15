import type { ExpoConfig } from "expo/config";

const NAVY = "#16305c";

const config: ExpoConfig = {
  name: "CityReady",
  slug: "cityready",
  owner: "cityready",
  scheme: "cityready",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  backgroundColor: NAVY,
  ios: {
    bundleIdentifier: "life.cityready.app",
    // v1 is phone-only: the tablet layout hasn't been designed or screenshotted for iPad yet.
    supportsTablet: false,
    // The App ID has Sign in with Apple enabled (it is the primary App ID for the web Services ID used by Cognito).
    // Declaring it here stops EAS capability sync from trying to switch it off.
    // (`usesAppleSignIn` alone isn't applied without expo-apple-authentication, so set the entitlement explicitly.)
    usesAppleSignIn: true,
    entitlements: { "com.apple.developer.applesignin": ["Default"] },
    config: { usesNonExemptEncryption: false },
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyAccessedAPITypes: [
        { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryUserDefaults", NSPrivacyAccessedAPITypeReasons: ["CA92.1"] },
        { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryFileTimestamp", NSPrivacyAccessedAPITypeReasons: ["C617.1", "0A2A.1", "3B52.1"] },
        { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategorySystemBootTime", NSPrivacyAccessedAPITypeReasons: ["35F9.1"] },
        { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryDiskSpace", NSPrivacyAccessedAPITypeReasons: ["E174.1", "85F4.1"] },
      ],
      // Collected, linked to the user, not used for tracking (must match store/APP_PRIVACY.md).
      NSPrivacyCollectedDataTypes: [
        ["NSPrivacyCollectedDataTypeEmailAddress", "NSPrivacyCollectedDataTypePurposeAppFunctionality"],
        ["NSPrivacyCollectedDataTypeName", "NSPrivacyCollectedDataTypePurposeAppFunctionality"],
        ["NSPrivacyCollectedDataTypeUserID", "NSPrivacyCollectedDataTypePurposeAppFunctionality"],
        ["NSPrivacyCollectedDataTypeOtherUserContent", "NSPrivacyCollectedDataTypePurposeAppFunctionality"],
        ["NSPrivacyCollectedDataTypeProductInteraction", "NSPrivacyCollectedDataTypePurposeAppFunctionality"],
      ].map(([type, purpose]) => ({
        NSPrivacyCollectedDataType: type,
        NSPrivacyCollectedDataTypeLinked: true,
        NSPrivacyCollectedDataTypeTracking: false,
        NSPrivacyCollectedDataTypePurposes: [purpose],
      })),
    },
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      NSCalendarsUsageDescription:
        "CityReady adds your compliance deadlines to a CityReady calendar so you get reminders.",
      NSCalendarsFullAccessUsageDescription:
        "CityReady adds your compliance deadlines to a CityReady calendar so you get reminders.",
      NSCalendarsWriteOnlyAccessUsageDescription:
        "CityReady adds your compliance deadlines to a CityReady calendar so you get reminders.",
    },
  },
  android: {
    package: "life.cityready.app",
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      monochromeImage: "./assets/monochrome-icon.png",
      backgroundColor: NAVY,
    },
    // Calendar only. Everything else the libraries might request is blocked.
    permissions: ["READ_CALENDAR", "WRITE_CALENDAR"],
    blockedPermissions: [
      "android.permission.RECORD_AUDIO", "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.READ_EXTERNAL_STORAGE", "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.READ_MEDIA_IMAGES", "android.permission.READ_MEDIA_VIDEO", "android.permission.READ_MEDIA_AUDIO",
    ],
  },
  web: { bundler: "metro", output: "single", favicon: "./assets/favicon.png" },
  plugins: [
    "expo-router",
    "expo-font",
    "expo-web-browser",
    "expo-secure-store",
    [
      "expo-splash-screen",
      {
        image: "./assets/splash-icon.png",
        imageWidth: 200,
        resizeMode: "contain",
        backgroundColor: NAVY,
        dark: { backgroundColor: "#0e2247" },
      },
    ],
    [
      "expo-calendar",
      {
        calendarPermission:
          "CityReady adds your compliance deadlines to a CityReady calendar so you get reminders.",
      },
    ],
  ],
  experiments: { typedRoutes: true, baseUrl: "/app" },
  extra: {
    eas: { projectId: "85644b1c-b3de-419d-937d-5a5f02bcb45c" },
    apiBase: process.env.EXPO_PUBLIC_API_BASE ?? "https://cityready.life",
    // Sign-in settings normally come from GET /api/v1/config; EXPO_PUBLIC_AUTH_DOMAIN / EXPO_PUBLIC_AUTH_CLIENT_ID override for dev.
  },
};

export default config;
