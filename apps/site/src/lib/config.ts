// Single source of truth: the same JSON the app and API use. Imported at build time.
import app from "../../../../config/app.json";
import sf from "../../../../config/jurisdictions/us-ca-san-francisco.json";

export { app, sf };
export const live = app.jurisdictions.filter((j) => j.status === "live");
export const SITE = "https://cityready.life";
export const EMAIL = app.links.supportEmail;
export const WEB_APP = "/app/";
