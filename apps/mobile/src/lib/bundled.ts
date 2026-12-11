// Config shipped inside the app so it works fully offline. Fresh copies are fetched in the background.
import type { Jurisdiction, PublicAppConfig } from "@cityready/core";
import appJson from "../../../../config/app.json";
import sf from "../../../../config/jurisdictions/us-ca-san-francisco.json";

const { ai, ...rest } = appJson as unknown as { ai: { enabled: boolean; limits: PublicAppConfig["ai"]["limits"] } } & Omit<PublicAppConfig, "ai">;

export const bundledAppConfig: PublicAppConfig = { ...rest, ai: { enabled: ai.enabled, limits: ai.limits } };

export const bundledJurisdictions: Record<string, Jurisdiction> = {
  [(sf as unknown as Jurisdiction).id]: sf as unknown as Jurisdiction,
};
