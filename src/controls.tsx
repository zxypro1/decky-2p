import { useStrings } from "./i18n";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { DialogButton, Focusable, TextField } from "@decky/ui";
import type { Command, State } from "./api";
import { openBrowser } from "./api";

export function Button({ children, click, tone = "", disabled }: {
  children: ReactNode; click: () => void; tone?: string; disabled?: boolean;
}) {
  return <DialogButton className={"btn " + tone} disabled={disabled} onClick={click}>{children}</DialogButton>;
}

export function Row({ children }: { children: ReactNode }) {
  return <Focusable className="row" flow-children="row">{children}</Focusable>;
}

export function Entry({ hint, value, change, secret }: {
  hint: string; value: string; change: (s: string) => void; secret?: boolean;
}) {
  return <div className="entry">
    <TextField placeholder={hint} value={value} bIsPassword={secret} bShowCopyAction={false}
      bShowClearAction={!secret} onChange={e => change(e.target.value)} />
  </div>;
}

function Picker({ names, index, change }: { names: string[]; index: number; change: (i: number) => void }) {
  return <Row>
    <Button disabled={names.length < 2} click={() => change((index + names.length - 1) % names.length)}>‹</Button>
    <b className="pick">{names[index]}</b>
    <Button disabled={names.length < 2} click={() => change((index + 1) % names.length)}>›</Button>
  </Row>;
}

export function Settings({ state, run, back, openVoice, openFolders }: {
  state: State; run: (req: Command) => void; back: () => void; openVoice: () => void;
  openFolders: (path: string, select: (path: string) => void) => void;
}) {
  const { t, language, notice } = useStrings();
  const preference = state.uiLanguage ?? "auto";
  const auth = state.chatgpt;
  const first = auth && (auth.focus != null || (state.provider === "OpenAI" && !state.profiles.OpenAI.hasKey));
  const [provider, setProvider] = useState(first ? "ChatGPT" : state.provider);
  const [selected, setSelected] = useState(auth?.focus || auth?.active);
  const [reveal, setReveal] = useState(false);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (auth?.focus) setSelected(auth.focus);
    setConfirm(false);
    setReveal(false);
  }, [auth?.focus, auth?.action]);
  const [key, setKey] = useState("");
  const [model, setModel] = useState(state.profiles[provider].model);
  const [base, setBase] = useState(state.profiles[provider].base);
  const [project, setProject] = useState(state.workspace);
  const [effort, setEffort] = useState(state.effort);
  const [autoScreen, setAutoScreen] = useState(state.autoScreen);
  const [forget, setForget] = useState(false);
  const names = Object.keys(state.profiles);
  const choose = (name: string) => {
    setConfirm(false);
    setProvider(name);
    setKey("");
    setForget(false);
    setModel(state.profiles[name].model);
    setBase(state.profiles[name].base);
    setEffort("");
  };
  const known = state.profiles[provider].hasKey && base === state.profiles[provider].base;
  const plan = provider === "ChatGPT";
  const accounts = auth?.accounts || [];
  const account = accounts.find(a => a.id === selected) || accounts[0];
  const models = account?.models ?? [];
  const chosen = models.find(m => m.id === model) || models[0];
  const connect = (id?: string) => run({op:"chatgpt_login", account:id});
  if (auth?.action) return <div className="pad">
    {auth.action === "login" ? <>
      <b>{t("Waiting for ChatGPT authorization")}</b>
      <p>{t("Sign in using the browser on this Deck to let 2P use your ChatGPT plan. Reopen the sidebar to see the result.")}</p>
      <p>{t("If your browser says this region is not supported, cancel sign-in and check OpenAI's supported countries and regions.")}</p>
      <small>{t("This temporary link expires in 5 minutes and works only on this device. Do not share it.")}</small>
      <Row><Button tone="login" click={() => openBrowser(auth.link)}>{t("Reopen browser")}</Button></Row>
      <Row><Button tone="subtle" click={() => setReveal(!reveal)}>{reveal ? t("Collapse link") : t("Show local sign-in link")}</Button></Row>
      {reveal && <div className="code">{auth.link}</div>}
      <Row><Button click={() => run({op:"chatgpt_cancel"})}>{t("Cancel sign-in")}</Button></Row>
    </> : <b>{{verify:t("Checking ChatGPT account…"), models:t("Loading available models…"), logout:t("Signing out of ChatGPT…")}[auth.action]}</b>}
  </div>;
  if (plan && auth.welcome && account?.allowed) return <div role="dialog" className="pad">
    <b>{t("ChatGPT plan authorized")}</b>
    <p>{t("After you pick a model and save, Chat and Code requests in 2P use your ChatGPT plan allowance or any enabled credits. View and limit usage in ChatGPT settings.")}</p>
    <Row><Button tone="active" click={() => run({op:"chatgpt_welcome"})}>{t("Got it")}</Button></Row>
    <Button tone="subtle" click={() => openBrowser()}>{t("Manage usage ↗")}</Button>
  </div>;
  const save = () => run({op:"settings", provider, effort, autoScreen, workspace:project,
    ...(plan ? {account:account?.id, model:chosen?.id} : {key, base, model, forget})});
  return <>
    <Row><Button click={back}>{t("Back")}</Button>
      <Button tone="active" disabled={plan && (!account?.allowed || !chosen)} click={save}>{t("Save")}</Button></Row>
    <div className="title">{t("Interface language")}</div>
    <Row>
      {([["auto", t("System")], ["en", "English"], ["zh", "简体中文"]] as const).map(([id, label]) =>
        <Button key={id} tone={preference === id ? "active" : ""}
          click={() => { if (id !== preference) run({ op: "ui_language", language: id }); }}>
          {label}
        </Button>)}
    </Row>
    <small>{t("Changes apply immediately. Whisper language is independent.")}</small>
    <div className="title">{t("Model provider")}</div>
    <Picker names={names.map(name => name === "Compatible" ? t("Compatible") : name)} index={names.indexOf(provider)} change={i => choose(names[i])} />
    {plan ? <>
      {account && <Picker names={accounts.map(a => {
          const label = language === "zh" ? a.label.replace(/^Account (?=\d)/, "账号 ") : a.label;
          return a.id === auth.active && a.allowed && state.provider === "ChatGPT" ? label + " · " + t("current") : label;
        })}
        index={accounts.indexOf(account)} change={i => {setSelected(accounts[i].id); setModel(""); setConfirm(false);}} />}
      {auth.notice && (!auth.focus || account?.id === auth.focus) && <div className="tag">{notice(auth.notice)}</div>}
      {account?.allowed ? <>
        <div className="title">{t("Plan models")}</div>
        {chosen && <Picker names={models.map(m => m.name)} index={models.indexOf(chosen)} change={i => setModel(models[i].id)} />}
        <Row><Button click={() => run({op:"chatgpt_models", account:account.id})}>{t("Refresh models")}</Button>
          <Button tone="subtle" click={() => openBrowser()}>{t("Manage usage ↗")}</Button></Row>
        <small>{t("Uses your ChatGPT plan and stops when your allowance runs out.")}</small>
      </> : <div className="pad">
        <b>{t("Use ChatGPT plan")}</b>
        <p>{t("Authorize in the browser on this Deck. Chat and Code use your ChatGPT plan allowance with no API key required.")}</p>
        <Row><Button tone="login" click={() => connect(account?.id)}>{account?.signed ? t("Authorize plan") : t("Continue with ChatGPT")}</Button></Row>
        <small>{t("Sign-in credentials stay on this device and are unencrypted.")}</small>
      </div>}
      {account && <Row>
        <Button click={() => connect()}>{t("Add account")}</Button>
        {account.allowed && <Button click={() => connect(account.id)}>{t("Sign in again")}</Button>}
        {account.signed && <Button click={() => setConfirm(true)}>{t("Sign out")}</Button>}
      </Row>}
      {confirm && <div className="pad">{t("Signing out clears local credentials and keeps related history.")}
        <Row><Button click={() => setConfirm(false)}>{t("Cancel")}</Button>
          <Button tone="active" click={() => run({op:"chatgpt_logout", account:account.id})}>{t("Confirm sign-out")}</Button></Row></div>}
      {!account?.allowed && <Row><Button tone="subtle" click={() => choose("OpenAI")}>{t("Switch to OpenAI API key")}</Button></Row>}

    </> : <>
    {provider === "OpenAI" && auth && <Row><Button tone="subtle" click={() => choose("ChatGPT")}>{t("Use ChatGPT plan")}</Button></Row>}
    {provider === "Compatible" && <>
      <Entry hint="http://127.0.0.1:11434/v1" value={base} change={setBase} />
      <div className="sub">{t("OpenAI-compatible endpoint. Re-enter the key if you change the URL.")}</div>
    </>}
    <Entry hint={t("Model ID")} value={model} change={setModel} />
    <Entry hint={known ? t("Saved · leave blank to keep") : t("API key")} value={key} secret change={v => {setKey(v);setForget(false);}} />
    {known && <Button tone="subtle" click={() => {setForget(!forget);setKey("");}}>{forget ? t("Removes on save · Undo") : t("Remove key for this provider")}</Button>}
    <div className="sub">{t("Keys are stored unencrypted in the local 2P settings folder.")}</div>
    </>}
    {provider !== "Claude" && (!plan || account?.allowed) && <>
      <div className="title">{t("Reasoning effort")}</div>
      <Row>{["", "low", "medium", "high"].map((value, i) =>
        <Button key={i} tone={effort === value ? "active" : ""} click={() => setEffort(value)}>{[t("Default"), t("Low"), t("Medium"), t("High")][i]}</Button>)}</Row>
      <small>{t("The model must support reasoning effort. Choose Default if you hit compatibility issues.")}</small>
    </>}
    <div className="title">{t("Game screen")}</div>
    <Row><Button tone={autoScreen ? "active" : ""} click={() => setAutoScreen(true)}>{t("Auto")}</Button>
      <Button tone={autoScreen ? "" : "active"} click={() => setAutoScreen(false)}>{t("Off")}</Button></Row>
    <small>{t("When you ask about the current game, 2P can send one frame to the selected model. If you attach screenshots, only those images are sent. Save to apply.")}</small>
    <Row><Button tone="subtle" click={openVoice}>{t("Voice settings")}</Button></Row>
    <div className="title">{t("Code project")}</div>
    <div className="folderPath" dir="ltr">{project ? "~/" + project : t("No project selected")}</div>
    <Row>
      <Button click={() => openFolders(project, setProject)}>{project ? t("Change folder") : t("Select folder")}</Button>
      {project && <Button tone="subtle" click={() => setProject("")}>{t("Clear")}</Button>}
    </Row>
    <div className="sub">{t("Save to apply. Code mode sends project instructions, source files it reads, and tool output to the selected provider. Commands run as your current user with full host access.")}</div>
  </>;
}
