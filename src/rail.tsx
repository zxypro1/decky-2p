import { useStrings } from "./i18n";
import { Focusable } from "@decky/ui";
import { art } from "./api";
import type { Mode, State } from "./api";
import { Button, Row } from "./controls";

const actions = [
  ["select", "New chat", "M12 4v16M4 12h16"],
  ["tree", "History", "M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2"],
  ["screenshots", "Screenshots", "M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M16 8h.1"],
  ["voice", "Voice settings", "M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10a7 7 0 0 0 14 0M12 17v4M9 21h6"],
  ["settings", "Settings", "M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0"],
  ["menu", "More", "M4 12h1m6.5 0h1m6.5 0h1"],
] as const;

export function Rail({ state, disabled, section, switchTo, pick, gameTitle, hasGame }: {
  state: State; disabled: boolean; section: string; switchTo: (mode: Mode) => void;
  pick: (op: typeof actions[number][0]) => void; gameTitle: string; hasGame: boolean;
}) {
  const { t } = useStrings();
  const plan = state.provider === "ChatGPT";
  const model = state.profiles[state.provider].model;
  return <Focusable className="rail" flow-children="column">
    <div className="brand"><img src={art(state.phase)} alt="" />
      <div><b>PLAYER TWO</b><div className="sub">Steam Deck</div></div>
    </div>
    <div className="modes"><Row>
      <Button tone={state.mode === "chat" ? "active" : ""} disabled={disabled} click={() => switchTo("chat")}>{t("L1 Chat")}</Button>
      <Button tone={state.mode === "dev" ? "active" : ""} disabled={disabled} click={() => switchTo("dev")}>{t("Code R1")}</Button>
    </Row></div>
    {actions.map(([key, label, path]) => <Button key={key}
      disabled={disabled} click={() => pick(key)}
      tone={"navItem" + ((key === "tree" ? "history" : key) === section ? " selected" : "")}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={path} /></svg>
      {t(label)}
    </Button>)}
    <div className="railFoot">
      {state.mode === "dev" && hasGame && <div className="sub">{gameTitle}</div>}
      <small>{plan ? t("ChatGPT plan") : state.provider === "Compatible" ? t("Compatible") : state.provider}</small>
      <div title={model}>{model || t("No model set")}</div>
    </div>
  </Focusable>;
}
