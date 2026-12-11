import type { ExpoConfig } from "expo/config";

const NAVY = "#16305c";

const config: ExpoConfig = {
  name: "CityReady",
  slug: "cityready",
  scheme: "cityready",
  version: "1.0.0",
  orientation: "default",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  backgroundColor: NAVY,
  ios: {
    bundleIdentifier: "life.cityready.app",
    supportsTablet: true,
    buildNumber: "1",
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
    versionCode: 1,
    adaptiveIcon: { foregroundImage: "./assets/adaptive-icon.png", backgroundColor: NAVY },
    permissions: ["READ_CALENDAR", "WRITE_CALENDAR"],
  },
  web: { bundler: "metro", output: "single", favicon: "./assets/favicon.png" },
  plugins: [
    "expo-router",
    "expo-font",
    "expo-web-browser",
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
    apiBase: process.env.EXPO_PUBLIC_API_BASE ?? "https://cityready.life",
  },
};

export default config;
