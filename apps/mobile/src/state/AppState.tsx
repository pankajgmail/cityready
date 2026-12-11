import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  assessAudit, auditContext, healthContext, parseAmount, runHealth, effectiveAnswers,
  type Answers, type AppConfig, type AuditResult, type ChecklistState, type HealthOutcome, type Jurisdiction, type PublicAppConfig,
} from "@cityready/core";
import { bundledAppConfig, bundledJurisdictions } from "../lib/bundled";
import { api } from "../lib/api";
import { KEYS, readJson, writeJson } from "../lib/storage";

/** Everything remembered per jurisdiction (kept on-device only). */
export interface JurisdictionData {
  answers: Answers;
  fyMonth?: number;
  fyYear?: number;
  health: Record<string, string>;
  checklist: ChecklistState;
}

interface Persisted {
  jurisdictionId: string | null;
  language: string;
  byJ: Record<string, JurisdictionData>;
}

const emptyData = (): JurisdictionData => ({ answers: {}, health: {}, checklist: {} });

export interface AppStateValue {
  ready: boolean;
  appConfig: PublicAppConfig;
  jurisdiction: Jurisdiction | null;
  /** True after the user has chosen a jurisdiction at least once. */
  hasChosen: boolean;
  selectJurisdiction: (id: string) => Promise<boolean>;
  language: string;
  setLanguage: (code: string) => void;

  data: JurisdictionData;
  setAnswer: (qid: string, value: string) => void;
  setFy: (year: number, month: number) => void;
  fyYear: number;
  fyMonth: number;
  audit: AuditResult | null;

  setHealthValue: (id: string, text: string) => void;
  healthOutcome: HealthOutcome | null;
  checkHealth: () => void;
  clearHealth: () => void;

  toggleCheck: (key: string) => void;
  clearChecklist: () => void;

  /** Context sent along with AI requests. */
  aiContext: () => Record<string, unknown>;
  pendingAsk: string | null;
  requestAsk: (q: string | null) => void;
}

const Ctx = createContext<AppStateValue | null>(null);

export function useApp(): AppStateValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside <AppStateProvider>");
  return v;
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [appConfig, setAppConfig] = useState<PublicAppConfig>(bundledAppConfig);
  const [jurisdictions, setJurisdictions] = useState<Record<string, Jurisdiction>>(bundledJurisdictions);
  const [persisted, setPersisted] = useState<Persisted>({ jurisdictionId: null, language: "en", byJ: {} });
  const [healthOutcome, setHealthOutcome] = useState<HealthOutcome | null>(null);
  const [pendingAsk, setPendingAsk] = useState<string | null>(null);
  const hydrated = useRef(false);

  // ---- hydrate from storage, then refresh config in the background ----
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [state, cachedCfg] = await Promise.all([readJson<Persisted>(KEYS.state), readJson<PublicAppConfig>(KEYS.appConfig)]);
      if (cancelled) return;
      if (state) setPersisted({ jurisdictionId: state.jurisdictionId ?? null, language: state.language || "en", byJ: state.byJ || {} });
      if (cachedCfg && Array.isArray(cachedCfg.jurisdictions)) setAppConfig(cachedCfg);
      const id = state?.jurisdictionId;
      if (id) {
        const cached = await readJson<Jurisdiction>(KEYS.jurisdiction(id));
        if (cached && !cancelled) setJurisdictions((j) => ({ ...j, [id]: cached }));
      }
      hydrated.current = true;
      setReady(true);

      // Background refresh (silently ignored when offline / API not deployed yet).
      try {
        const fresh = await api.config();
        if (!cancelled && fresh && Array.isArray(fresh.jurisdictions)) { setAppConfig(fresh); void writeJson(KEYS.appConfig, fresh); }
      } catch { /* offline: keep bundled/cached */ }
      if (id) {
        try {
          const j = await api.jurisdiction(id);
          if (!cancelled && j && j.id === id) { setJurisdictions((m) => ({ ...m, [id]: j })); void writeJson(KEYS.jurisdiction(id), j); }
        } catch { /* keep what we have */ }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // ---- persist (debounced) ----
  useEffect(() => {
    if (!hydrated.current) return;
    const t = setTimeout(() => void writeJson(KEYS.state, persisted), 300);
    return () => clearTimeout(t);
  }, [persisted]);

  const jid = persisted.jurisdictionId;
  const jurisdiction = jid ? jurisdictions[jid] ?? null : null;
  const data = (jid && persisted.byJ[jid]) || emptyData();

  const patchData = useCallback((fn: (d: JurisdictionData) => JurisdictionData) => {
    setPersisted((p) => {
      if (!p.jurisdictionId) return p;
      const cur = p.byJ[p.jurisdictionId] || emptyData();
      return { ...p, byJ: { ...p.byJ, [p.jurisdictionId]: fn(cur) } };
    });
  }, []);

  const selectJurisdiction = useCallback(async (id: string) => {
    let j: Jurisdiction | undefined = jurisdictions[id] || bundledJurisdictions[id];
    if (!j) j = (await readJson<Jurisdiction>(KEYS.jurisdiction(id))) ?? undefined;
    if (!j) {
      try { j = await api.jurisdiction(id); } catch { return false; }
    }
    const loaded = j;
    setJurisdictions((m) => ({ ...m, [id]: loaded }));
    void writeJson(KEYS.jurisdiction(id), loaded);
    setHealthOutcome(null);
    setPersisted((p) => ({ ...p, jurisdictionId: id }));
    // refresh in the background
    api.jurisdiction(id).then((fresh) => {
      if (fresh && fresh.id === id) { setJurisdictions((m) => ({ ...m, [id]: fresh })); void writeJson(KEYS.jurisdiction(id), fresh); }
    }).catch(() => {});
    return true;
  }, [jurisdictions]);

  const now = new Date();
  const fyMonth = data.fyMonth ?? jurisdiction?.audit.defaultFiscalYearEndMonth ?? 6;
  const fyYear = data.fyYear ?? now.getFullYear();

  const audit = useMemo(
    () => (jurisdiction ? assessAudit(jurisdiction.audit, data.answers, fyYear, fyMonth) : null),
    [jurisdiction, data.answers, fyYear, fyMonth],
  );

  const setAnswer = useCallback((qid: string, value: string) => patchData((d) => ({ ...d, answers: { ...d.answers, [qid]: value } })), [patchData]);
  const setFy = useCallback((year: number, month: number) => patchData((d) => ({ ...d, fyYear: year, fyMonth: month })), [patchData]);
  const setHealthValue = useCallback((id: string, text: string) => patchData((d) => ({ ...d, health: { ...d.health, [id]: text } })), [patchData]);

  const checkHealth = useCallback(() => {
    if (!jurisdiction) return;
    const values: Record<string, number | null> = {};
    for (const g of jurisdiction.health.groups) {
      for (const f of g.fields) {
        values[f.id] = parseAmount(data.health[f.id]);
      }
    }
    setHealthOutcome(runHealth(jurisdiction.health, values));
  }, [jurisdiction, data.health]);

  const clearHealth = useCallback(() => { patchData((d) => ({ ...d, health: {} })); setHealthOutcome(null); }, [patchData]);

  const toggleCheck = useCallback((key: string) => patchData((d) => ({ ...d, checklist: { ...d.checklist, [key]: !d.checklist[key] } })), [patchData]);
  const clearChecklist = useCallback(() => patchData((d) => ({ ...d, checklist: {} })), [patchData]);

  const language = persisted.language;
  const setLanguage = useCallback((code: string) => setPersisted((p) => ({ ...p, language: code })), []);

  const aiContext = useCallback(() => {
    const ctx: Record<string, unknown> = { today: new Date().toISOString().slice(0, 10) };
    if (jurisdiction && audit) ctx.audit = auditContext(jurisdiction.audit, effectiveAnswers(jurisdiction.audit, data.answers), audit);
    if (healthOutcome && healthOutcome.ok) ctx.healthCheck = healthContext(healthOutcome.tests);
    return ctx;
  }, [jurisdiction, audit, data.answers, healthOutcome]);

  const value: AppStateValue = {
    ready, appConfig, jurisdiction, hasChosen: !!jid && !!jurisdiction, selectJurisdiction, language, setLanguage,
    data, setAnswer, setFy, fyYear, fyMonth, audit,
    setHealthValue, healthOutcome, checkHealth, clearHealth,
    toggleCheck, clearChecklist, aiContext, pendingAsk, requestAsk: setPendingAsk,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export type { AppConfig };
