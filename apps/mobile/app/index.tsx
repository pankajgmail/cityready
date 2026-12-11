import { Redirect } from "expo-router";
import { useApp } from "../src/state/AppState";
export default function Root() {
  const { hasChosen } = useApp();
  return <Redirect href={hasChosen ? "/audit" : "/onboarding"} />;
}
