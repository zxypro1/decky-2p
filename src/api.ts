import type { Language } from "./i18n";
import { Navigation, Router } from "@decky/ui";
import { callable } from "@decky/api";

export type Phase = "idle" | "thinking" | "working" | "waiting" | "error" | "done";
export type Mode = "chat" | "dev";
export type Game = { id: string; name: string };
export type Screenshot = { id: string; game: string; time: number; thumb?: string };
export type ScreenshotPage = { items: Screenshot[]; total: number; page: number; pages: number };
export type AlbumImage = { id: string; game: string; src: string };
export type Attachment = { id: string; items: AlbumImage[] };
export type Message = {
  role: "user" | "assistant" | "tool";
  text: string;
  game?: Game;
  attached: boolean;
  screenshots?: Game[];
  screen?: boolean;
  screenNote?: string;
  tools: string[];
  tokens: number;
};
export type Branch = { id: string; parent?: string; text: string; time: number; summary: boolean };
export type Plan = {
  action: "" | "login" | "verify" | "models" | "logout";
  focus: string | null;
  active?: string;
  link: string;
  notice: string;
  welcome: boolean;
  accounts: { id: string; label: string; signed: boolean; allowed: boolean;
    models: { id: string; name: string }[] }[];
};
export type State = {
  uiLanguage: Language;
  chatgpt: Plan;
  localVoice: boolean;
  voice: {
    source: string; device: "cpu" | "vulkan"; language: "auto" | "zh" | "en";
    available: boolean; ready: boolean; installed: string[];
    sizes: Record<string, number>; downloading: string; received: number;
    stopping: boolean; notice: string; error: string;
  };
  phase: Phase;
  busy: boolean;
  status: string;
  error: string;
  partial: string;
  messages: Message[];
  total: number;
  queued: number;
  mode: Mode;
  head?: string;
  profiles: Record<string, { hasKey: boolean; model: string; base: string }>;
  provider: string;
  effort: string;
  autoScreen: boolean;
  workspace: string;
  pending?: { id: string; path: string; detail: string; name: string };
};
export type Command = { op: string; [key: string]: unknown };
type Reply = {
  state: State;
  error?: string;
  attachment?: Attachment;
  draft?: string;
  tree?: Branch[];
  resources?: string[];
  exported?: string;
};
export const rpc = callable<[req: Command], Reply>("request");
export type FolderPage = {
  path: string; names: string[]; page: number; pages: number; selectable: boolean;
};
export const listFolders = callable<[{ op: "folders"; path: string; page: number }],
  { folders?: FolderPage; error?: string }>("request");
export const listScreenshots = callable<[{ op: "screenshots"; page: number; size: number; refresh: boolean; filter?: string }],
  { screenshots?: ScreenshotPage; error?: string }>("request");

type App = { appid?: number; display_name?: string; name?: string };
export function screenshotGame(id: string) {
  const steam = window as unknown as { appStore?: { GetAppOverviewByAppID?(id: number): App } };
  try {
    const app = steam.appStore?.GetAppOverviewByAppID?.(Number(id));
    return app?.display_name || app?.name || "App " + id;
  } catch { return "App " + id; }
}
export function currentGame(): Game | undefined {
  const steam = window as unknown as {
    SteamUIStore?: { MainRunningApp?: App; MainRunningAppID?: number };
    appStore?: { GetAppOverviewByAppID?(id: number): App };
    Router?: { MainRunningApp?: App };
  };
  const store = steam.SteamUIStore;
  const app: App | undefined = store?.MainRunningApp ?? steam.Router?.MainRunningApp ?? Router?.MainRunningApp;
  const id = app?.appid ?? store?.MainRunningAppID;
  if (!id) return;
  const name = app?.display_name || app?.name || steam.appStore?.GetAppOverviewByAppID?.(id)?.display_name;
  return { id: String(id), name: name || "App " + id };
}

export const art = (phase: Phase) => "http://127.0.0.1:1337/plugins/2P/assets/" + phase + ".png";
export const phases = {
  idle: "Online", working: "Running", thinking: "Thinking", waiting: "Needs approval", done: "Done", error: "Error"
} as const satisfies Record<Phase, string>;

// Only hand Steam a short-lived local redirect. OAuth credentials stay in Python.
export function openBrowser(link = "https://chatgpt.com/settings/usage") {
  if (link !== "https://chatgpt.com/settings/usage" &&
      !/^http:\/\/127\.0\.0\.1:\d{1,5}\/start\/[A-Za-z0-9_-]+$/.test(link)) return false;
  try {
    const steam = window as unknown as { SteamClient?: { WebChat?: {
      OpenURLInClient?(url: string, pid: number, external: boolean): void;
    } } };
    const chat = steam.SteamClient?.WebChat;
    if (chat?.OpenURLInClient) chat.OpenURLInClient(link, 0, true);
    else Navigation.NavigateToExternalWeb(link);
    return true;
  } catch { return false; }
}
