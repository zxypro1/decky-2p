import { createContext, useContext, useEffect, useState } from "react";
import { chinese, notices } from "./zh";

export type Language = "auto" | "en" | "zh";
type Locale = Exclude<Language, "auto">;
type Label = keyof typeof chinese;

function normalize(language?: string): Locale {
  return /^(?:[st]chinese|chinese|zh(?:[-_].*)?)$/i.test(language?.trim() ?? "") ? "zh" : "en";
}

function browserLanguage(): Locale {
  return normalize(window.document?.documentElement?.lang || window.navigator?.language);
}

async function steamLanguage(): Promise<Locale> {
  const steam = window as unknown as {
    SteamClient?: { Settings?: { GetCurrentLanguage?: () => Promise<string> } };
  };
  try {
    const name = await steam.SteamClient?.Settings?.GetCurrentLanguage?.();
    if (typeof name === "string" && name.trim()) return normalize(name);
  } catch { /* Steam may still be starting. */ }
  return browserLanguage();
}

// Only translate known UI notices. Never run message text, file contents or command output through this.
function translateNotice(text: string) {
  const lookup = (key: string) => Object.prototype.hasOwnProperty.call(notices, key) ? notices[key] : key;
  const turn = /^Turn (\d+)$/.exec(text);
  if (turn) return `第 ${turn[1]} 轮`;
  const step = /^ChatGPT (.+?) (?:failed · (.+)|timed out\. Check your network\.)$/.exec(text);
  if (step) return `ChatGPT ${lookup(step[1])}` + (step[2] ? "失败 · " + lookup(step[2]) : "超时，请检查网络");
  if (/^(?:ChatGPT (?:\d+|Interrupted)|HTTP \d+) · /.test(text)) {
    return text.replace(/^ChatGPT Interrupted/, "ChatGPT 中断").split(" · ").map(lookup).join(" · ");
  }
  return lookup(text);
}

function strings(language: Locale) {
  const zh = language === "zh";
  return {
    locale: zh ? "zh-CN" as const : "en-US" as const,
    language,
    t(label: Label, values?: Record<string, string | number>): string {
      const message = zh ? chinese[label] : label;
      return values ? message.replace(/\{(\w+)\}/g, (_, name) => String(values[name])) : message;
    },
    notice: (text: string) => zh ? translateNotice(text) : text,
  };
}

const languages = { zh: strings("zh"), en: strings("en") };
export const Interface = createContext(languages.en);
export const useStrings = () => useContext(Interface);

export function useInterface(preference: Language = "auto", visible: boolean) {
  const [system, setSystem] = useState(browserLanguage);
  useEffect(() => {
    if (!visible || preference !== "auto") return;
    let revision = 0;
    const refresh = () => {
      const current = ++revision;
      void steamLanguage().then(lang => { if (revision === current) setSystem(lang); });
    };
    refresh();
    window.addEventListener?.("languagechange", refresh);
    const root = window.document?.documentElement;
    const observer = root && typeof MutationObserver !== "undefined" ? new MutationObserver(refresh) : undefined;
    observer?.observe(root, { attributes: true, attributeFilter: ["lang"] });
    return () => {
      ++revision;
      observer?.disconnect();
      window.removeEventListener?.("languagechange", refresh);
    };
  }, [visible, preference]);
  return languages[preference === "zh" || preference === "en" ? preference : system];
}

export async function phaseLabel(preference: Language, label: Label) {
  const lang = preference === "zh" || preference === "en" ? preference : await steamLanguage();
  return languages[lang].t(label);
}
