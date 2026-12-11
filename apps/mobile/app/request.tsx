// /app/request: deep link from cityready.life/request/ (optionally ?place=...).
import React from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useApp } from "../src/state/AppState";
import { Banner, Screen, ScreenHeader } from "../src/components/ui";
import { RequestForm } from "./onboarding";

export default function RequestScreen() {
  const router = useRouter();
  const { appConfig } = useApp();
  const { place } = useLocalSearchParams<{ place?: string }>();
  const done = () => (router.canGoBack() ? router.back() : router.replace("/"));
  return (
    <Screen>
      <ScreenHeader title="Request a county" back />
      {appConfig.features.jurisdictionRequests
        ? <RequestForm onDone={done} initialPlace={typeof place === "string" ? place : ""} />
        : <Banner tone="warn" icon="alert-circle" title="Not available">County requests are paused right now. Please email support instead.</Banner>}
    </Screen>
  );
}
