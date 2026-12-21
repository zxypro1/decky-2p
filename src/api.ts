import { Router } from "@decky/ui";
import { callable } from "@decky/api";

export type Phase = "idle" | "thinking" | "working" | "waiting" | "error" | "done";
export type Mode = "chat" | "dev";
export type Game = { id: string; name: string };
export type Attachment = { id: string; src: string; game: string };
export type Message = {
  role: "user" | "assistant" | "tool";
  text: string;
  game?: Game;
  attached: boolean;
  tools: string[];
  tokens: number;
};
export type Branch = { id: string; parent?: string; text: string; time: number; summary: boolean };
export type State = {
  localVoice: boolean;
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

type App = { appid?: number; display_name?: string; name?: string };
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
export const phases: Record<Phase, string> = {
  idle: "在线", working: "执行中", thinking: "思考中", waiting: "等待确认", done: "已完成", error: "出错了"
};
