import { useCallback, useRef, useState } from "react";
import type { Citation } from "@cityready/core";
import { api, aiErrorMessage } from "./api";
import { useApp } from "../state/AppState";

export interface ChatMsg { id: number; role: "user" | "assistant"; content: string; citations?: Citation[]; error?: boolean; offline?: boolean }

export function useChat() {
  const { jurisdiction, appConfig, language, aiContext } = useApp();
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [busy, setBusy] = useState(false);
  const idRef = useRef(1);
  const busyRef = useRef(false);

  const send = useCallback(async (raw: string) => {
    if (!jurisdiction || busyRef.current) return;
    const question = raw.trim().slice(0, appConfig.ai.limits.question);
    if (!question) return;
    const turns = appConfig.ai.limits.historyTurns || 6;
    let history: { role: "user" | "assistant"; content: string }[] = [];
    setMessages((m) => {
      history = m.filter((x) => !x.error).slice(-turns).map((x) => ({ role: x.role, content: x.content }));
      return [...m, { id: idRef.current++, role: "user", content: question }];
    });
    busyRef.current = true; setBusy(true);
    try {
      const r = await api.ask({ jurisdiction: jurisdiction.id, question, history, context: aiContext(), language });
      setMessages((m) => [...m, { id: idRef.current++, role: "assistant", content: r.answer, citations: r.citations }]);
    } catch (e) {
      const { text, offline } = aiErrorMessage(e);
      setMessages((m) => [...m, { id: idRef.current++, role: "assistant", content: text, error: true, offline }]);
    } finally {
      busyRef.current = false; setBusy(false);
    }
  }, [jurisdiction, appConfig, language, aiContext]);

  const reset = useCallback(() => setMessages([]), []);
  return { messages, busy, send, reset };
}
