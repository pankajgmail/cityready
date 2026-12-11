// Single source of truth: the same JSON the app and API use. Imported at build time.
import app from "../../../../config/app.json";
import sf from "../../../../config/jurisdictions/us-ca-san-francisco.json";

export { app, sf };
export const live = app.jurisdictions.filter((j) => j.status === "live");
export const SITE = "https://cityready.life";
export const EMAIL = app.links.supportEmail;
export const WEB_APP = "/app/";

// Optional store links. Add "appStore" / "playStore" under links in config/app.json when the apps are published.
const links = app.links as { appStore?: string; playStore?: string };
export const STORE = { appStore: links.appStore, playStore: links.playStore };
export const APP_REQUEST = "https://cityready.life/app/request";
