import { useCallback, useRef, useState } from "react";
import type { Citation } from "@cityready/core";
import { api, aiErrorMessage, moderationHit, type ModerationHit } from "./api";
import { useApp } from "../state/AppState";

export interface ChatMsg { id: number; role: "user" | "assistant"; content: string; citations?: Citation[]; error?: boolean; offline?: boolean }

export function useChat() {
  const { jurisdiction, appConfig, language, aiContext } = useApp();
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [busy, setBusy] = useState(false);
  const idRef = useRef(1);
  const busyRef = useRef(false);
  const msgsRef = useRef<ChatMsg[]>([]);
  msgsRef.current = messages;
  const [modHit, setModHit] = useState<ModerationHit | null>(null);

  const send = useCallback(async (raw: string): Promise<"ok" | "moderation" | "skipped"> => {
    if (!jurisdiction || busyRef.current) return "skipped";
    const question = raw.trim().slice(0, appConfig.ai.limits.question);
    if (!question) return "skipped";
    setModHit(null);
    const userId = idRef.current++;
    const turns = appConfig.ai.limits.historyTurns || 6;
    const history = msgsRef.current.filter((x) => !x.error).slice(-turns).map((x) => ({ role: x.role, content: x.content }));
    setMessages((m) => [...m, { id: userId, role: "user", content: question }]);
    busyRef.current = true; setBusy(true);
    try {
      const r = await api.ask({ jurisdiction: jurisdiction.id, question, history, context: aiContext(), language });
      setMessages((m) => [...m, { id: idRef.current++, role: "assistant", content: r.answer, citations: r.citations }]);
      return "ok";
    } catch (e) {
      const hit = moderationHit(e);
      if (hit) { setMessages((m) => m.filter((x) => x.id !== userId)); setModHit(hit); return "moderation"; }
      const { text, offline } = aiErrorMessage(e);
      setMessages((m) => [...m, { id: idRef.current++, role: "assistant", content: text, error: true, offline }]);
      return "ok";
    } finally {
      busyRef.current = false; setBusy(false);
    }
  }, [jurisdiction, appConfig, language, aiContext]);

  const reset = useCallback(() => { setMessages([]); setModHit(null); }, []);
  return { messages, busy, send, reset, modHit, clearModHit: () => setModHit(null) };
}
