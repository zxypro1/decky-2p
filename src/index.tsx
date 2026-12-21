import { useEffect, useRef, useState } from "react";
import { addEventListener, definePlugin, removeEventListener, toaster, useQuickAccessVisible } from "@decky/api";
import { Focusable } from "@decky/ui";
import { art, currentGame, openBrowser, phases, rpc } from "./api";
import type { Attachment, Branch, Command, Message, Mode, Phase, State } from "./api";
import { Button, Entry, Row, Settings } from "./controls";
import { style } from "./style";
import { VoicePanel } from "./voice";
import { usePanelSpace, useTranscript } from "./viewport";

const drafts = { chat: "", dev: "" };
let picture: Attachment | undefined;
let isOpen = false;

function Bubble({ m, gameId }: { m: Message; gameId?: string }) {
  const [open, setOpen] = useState(false);
  if (m.role === "tool") return <div className="msg tool">
    <Button tone="subtle" click={() => setOpen(!open)}>{open ? "收起输出" : "查看工具输出"}</Button>
    {open && <div className="code">{m.text || "∅"}</div>}
  </div>;
  const otherGame = m.game?.id && m.game.id !== gameId ? m.game.name : "";
  return <div className={"msg " + m.role}>
    {(m.role === "assistant" || m.attached || otherGame) && <strong>
      {m.role === "user" ? "你" : "2P"}{otherGame && " · " + otherGame}
      {m.attached && " · 截图"}{m.tokens > 0 && <small>　{m.tokens} tokens</small>}
    </strong>}
    {m.text.split(/```/).map((part, i) => i % 2
      ? <div className="code tool" key={i}>{part}</div> : part)}
    {m.tools.length > 0 && <small>↳ {m.tools.join(" · ")}</small>}
  </div>;
}

function Panel() {
  const visible = useQuickAccessVisible();
  const [state, setState] = useState<State>();
  const [game, setGame] = useState(currentGame);
  const [page, setPage] = useState<"main" | "menu" | "settings" | "history">("main");
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [shot, setShot] = useState(picture);
  const [voicePage, setVoicePage] = useState(false);
  const [recording, setRecording] = useState(false);
  const [capped, setCapped] = useState(false);
  const [offset, setOffset] = useState(0);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [commands, setCommands] = useState<string[]>([]);
  const [exported, setExported] = useState("");
  const [working, setWorking] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [zoom, setZoom] = useState(false);
  const pending = useRef(false);
  const sequence = useRef(0);
  const recordingRef = useRef(false);
  const mode = state?.mode;
  const accountAction = state?.chatgpt?.action;
  const accountFocus = state?.chatgpt?.focus;
  useEffect(() => {
    if (accountFocus != null) { setVoicePage(false); setPage("settings"); }
  }, [accountFocus]);
  useEffect(() => {
    if (!visible || !accountAction) return;
    const timer = setInterval(() => void refresh(), 750);
    return () => clearInterval(timer);
  }, [visible, accountAction]);
  const approval = state?.pending;
  const main = (page === "main" && !voicePage) || !!approval;
  const download = state?.voice?.downloading;
  useEffect(() => {
    if (!visible || !download || state?.busy || accountAction) return;
    const timer = setInterval(() => void refresh(offset), 650);
    return () => clearInterval(timer);
  }, [visible, download, state?.busy, accountAction, offset]);
  const showing = main && visible && !!state;
  const stage = usePanelSpace(visible && !!state && (main || voicePage));
  useEffect(() => { if (stage.current) stage.current.scrollTop = 0; }, [voicePage]);
  const { feed, items, latest, away } = useTranscript(showing, approval?.id, offset, mode);
  useEffect(() => {
    if (approval) { setExpanded(false); setZoom(false); }
  }, [approval?.id]);

  function edit(value: string) {
    if (mode) drafts[mode] = value;
    setText(value);
  }
  useEffect(() => { if (mode) setText(drafts[mode]); }, [mode]);
  function attach(value?: Attachment) {
    setZoom(false);
    picture = value;
    setShot(value);
  }
  async function refresh(start = 0) {
    if (pending.current) return;
    const stamp = ++sequence.current;
    try {
      const result = await rpc({ op: "state", offset: start });
      if (stamp !== sequence.current) return;
      if (result.error) setError(result.error);
      else { setState(result.state); setOffset(start); }
    } catch { setError("无法连接 2P 后台，请重新加载插件"); }
  }
  useEffect(() => {
    isOpen = visible;
    if (!visible) return;
    void refresh();
    setGame(currentGame());
    const timer = setInterval(() => {
      const next = currentGame();
      setGame(last => last?.id === next?.id && last?.name === next?.name ? last : next);
    }, 2000);
    return () => {
      clearInterval(timer);
      isOpen = false;
      if (recordingRef.current) {
        void rpc({ op: "discard" }).catch(() => {});
        recordingRef.current = false;
        setRecording(false);
      }
    };
  }, [visible]);
  useEffect(() => {
    if (!visible || !state?.busy || approval) return;
    const timer = setInterval(() => void refresh(), 350);
    return () => clearInterval(timer);
  }, [visible, state?.busy, approval?.id]);
  useEffect(() => {
    if (!visible || !approval) return;
    const timer = setInterval(() => void refresh(), 2000);
    return () => clearInterval(timer);
  }, [visible, approval?.id]);
  useEffect(() => {
    if (!recording) return;
    // The recorder stops itself at 30 s of samples (32 s wall timeout).
    // Hold the clip until explicit confirmation, discard or closing the sidebar.
    setCapped(false);
    const timer = setTimeout(() => setCapped(true), 32000);
    return () => clearTimeout(timer);
  }, [recording]);

  async function run(req: Command) {
    if (pending.current) return;
    pending.current = true;
    ++sequence.current;
    setWorking(req.op);
    setError("");
    let refreshVoice = false;
    const gameNow = currentGame();
    setGame(gameNow);
    try {
      if (req.op === "record") recordingRef.current = true;
      const result = await rpc({ ...req, game: gameNow });
      if (result.error) {
        setError(result.error);
        refreshVoice = req.op === "record" || req.op.startsWith("voice_");
        if (req.op === "record") recordingRef.current = false;
        return;
      }
      setState(result.state);
      if (req.op === "chatgpt_login" && !openBrowser(result.state.chatgpt.link))
        setError("无法启动浏览器，请在本机打开下方临时链接");
      setOffset(0);
      if (result.attachment) { attach(result.attachment); setPage("main"); }
      if (["send", "select", "settings", "check", "queue", "steer"].includes(req.op)) latest();
      if (["remove", "settings", "select", "send"].includes(req.op)) attach();
      setExported(result.exported || "");
      if (req.op === "tree") {
        setBranches(result.tree || []);
        setCommands(result.resources || []);
        setPage("history");
      } else if (["settings", "select", "check", "send"].includes(req.op)) setPage("main");
      if (["send", "steer", "queue"].includes(req.op) && req.text === text) edit("");
      if (req.op === "record" && recordingRef.current) setRecording(true);
      if (result.draft) edit((text + " " + result.draft).trim());
    } catch { setError("后台连接中断，请重新打开侧栏查看任务"); }
    finally {
      if (req.op === "discard" || req.op === "transcribe") {
        recordingRef.current = false;
        setRecording(false);
      }
      pending.current = false;
      setWorking("");
      if (refreshVoice) void refresh(offset);
    }
  }
  if (!state) return <div className="twoP"><style>{style}</style>
    {error || "正在连接 2P…"}<Button click={() => void refresh()}>重试</Button></div>;
  const profile = state.profiles[state.provider];
  const plan = state.provider === "ChatGPT";
  const connected = plan && state.chatgpt.accounts.some(a => a.id === state.chatgpt.active && a.allowed &&
    a.models.some(m => m.id === profile.model));
  const ready = (connected || profile.hasKey || state.provider === "Compatible") && (mode === "chat" || !!state.workspace);
  const locked = state.busy || recording || !!working;
  const switchTo = (next: Mode) => { if (!locked && mode !== next) void run({ op: "settings", mode: next }); };
  function send(op = "send") {
    if (!text.trim() && !shot) return;
    if (!state?.busy && text.trim() === "/new") { edit(""); void run({ op: "select" }); return; }
    if (!state?.busy && text.trim() === "/tree") { edit(""); void run({ op: "tree" }); return; }
    void run({ op, text, attachment: shot?.id });
  }
  const openVoice = () => { setError(""); setVoicePage(true); };
  const voice = () => {
    if (!recording && state.voice && !state.voice.ready) openVoice();
    else void run({ op: recording ? "transcribe" : "record" });
  };
  const capture = () => void run({ op: "capture" });
  const back = () => {
    if (voicePage) { setVoicePage(false); setError(""); return; }
    if (accountAction) return;
    if (accountFocus != null) void run({op: "chatgpt_dismiss"});
    setPage("main");
    setError("");
  };
  const expand = () => { setZoom(false); setExpanded(!expanded); };
  const menu = () => { setZoom(false); setPage("menu"); };
  const canExpand = !recording && !working && !approval;
  const gameTitle = game ? game.name + "  #" + game.id : "未检测到运行中的游戏";
  return <Focusable className="twoP" flow-children="vertical"
    actionDescriptionMap={main && !approval ? { 7: "上翻", 8: "下翻", 16: expanded ? "收起" : "展开对话" } : {}}
    onButtonDown={e => {
      const button = e.detail.button;
      if (!visible || e.detail.is_repeat) return;
      const scroll = voicePage && !approval ? stage.current : feed.current;
      if ((button === 7 || button === 8) && scroll) {
        const step = Math.max(48, scroll.clientHeight - 50);
        scroll.scrollBy(0, button === 7 ? -step : step);
      } else if (voicePage && !approval) {
        if (button !== 2) return;
        back();
      } else if (button === 2 && recording) void run({ op: "discard" });
      else if (button === 2 && page !== "main" && !approval) back();
      else if (page !== "main" || approval || working) return;
      else if (button === 2 && zoom) setZoom(false);
      else if ((button === 16 || (button === 2 && expanded)) && canExpand) expand();
      else if (expanded) return;
      else if (button === 13 && !locked) menu();
      else if (button === 3 && !locked && game) capture();
      else if (button === 4 && !state.busy) voice();
      else if (button === 5 || button === 6) switchTo(button === 5 ? "chat" : "dev");
      else if (button === 14 && !locked) send();
      else return;
      e.stopPropagation();
      e.preventDefault();
    }}>
    <style>{style}</style>
    <div ref={stage} className={main ? "stage" : voicePage ? "page voicePage" : "page"}>
    <div className="top">
      <img src={art(state.phase)} alt="2P" />
      <div className="identity">
        <div><b>PLAYER TWO</b><em>{phases[state.phase]}</em></div>
        <div className="tag" title={gameTitle}>{gameTitle}</div>
      </div>
      {main && !approval && <div className="topActions"><Row>
        <Button tone="quiet" disabled={!canExpand} click={expand}>{expanded ? "收起" : "展开"}</Button>
        {!expanded && <Button tone="quiet" disabled={locked} click={menu}>更多</Button>}
      </Row></div>}
    </div>
    {(error || (main && state.error)) && <div className="warn">{error || state.error}</div>}
    {main && plan && state.error.includes("429") && <Button tone="active" click={() => openBrowser()}>管理 ChatGPT 用量</Button>}
    {working && working !== "transcribe" && <small>处理中…</small>}
    {page === "settings" && !approval && <div style={{display: voicePage ? "none" : "contents"}}>
      <Settings state={state} run={run} back={back} openVoice={openVoice} />
    </div>}
    {approval ? <>
      <div className="title">{approval.name} · {approval.path}</div>
      {approval.name === "bash" && <div className="warn">命令未隔离，可访问账户文件和网络。请逐字检查。</div>}
      <div ref={feed} className="pad feed code" dir="ltr" style={{unicodeBidi:"isolate"}}>{approval.detail}</div>
      <small>L2 / R2 浏览 · 仅批准本次</small>
      <Row><Button click={() => run({op: "decide", id: approval.id, allow: false})}>拒绝</Button>
        <Button tone="active" click={() => run({op: "decide", id: approval.id, allow: true})}>允许一次</Button></Row>
      <Button tone="subtle" click={() => run({op: "abort"})}>停止任务</Button>
    </> : voicePage ? <VoicePanel state={state} run={run} back={back} /> : page === "menu" ? <>
      <div className="pad">
        <div>{plan ? "ChatGPT 订阅" : state.provider} · {profile.model}</div>
        {plan && <Button tone="subtle" click={() => openBrowser()}>管理 ChatGPT 用量</Button>}
        <div className="sub">L2 / R2 翻页 · R3 展开对话 · ☰ 发送</div>
      </div>
      <Row><Button click={back}>返回</Button><Button click={() => run({op: "select"})}>新对话</Button></Row>
      <Row><Button click={() => run({op: "tree"})}>历史</Button>
        <Button click={() => setPage("settings")}>设置</Button></Row>
      <Row><Button tone="subtle" click={openVoice}>语音设置</Button></Row>
      <Button tone="subtle" disabled={!game || !!working} click={() => run({op:"recent"})}>最近一张</Button>
      <small>只选取当前游戏的 Steam 截图，预览后手动发送。</small>
    </> : page === "settings" ? null : page === "history" ? <>
      <Row><Button click={back}>返回</Button>
        <Button click={() => run({op:"select"})}>新对话</Button>
        <Button disabled={!state.total} click={() => run({op:"send", text:"/compact"})}>压缩</Button></Row>
      {commands.map(command => <Row key={command}><Button click={() => { edit("/" + command + " "); back(); }}>/{command}</Button></Row>)}
      <Row><Button tone="subtle" disabled={!state.total} click={() => run({op: "export"})}>导出当前分支到本机</Button></Row>
      {exported && <small>{exported}</small>}
      <div className="title">会话分支</div>
      <small>选择一个节点继续，之后的旧消息仍会保留。</small>
      {branches.map(b => <Row key={b.id}><Button tone={b.id === state.head ? "active" : "subtle"}
        click={() => run({op:"select", id:b.id})}>
        {new Date(b.time * 1000).toLocaleString()} {b.summary ? "· 摘要" : b.parent ? "↳" : "●"}<br/>
        {b.text.slice(0, 38)}</Button></Row>)}
      {!branches.length && <div className="pad">此项目和服务还没有历史记录。</div>}
    </> : <>
      {!expanded && <div className="modes">
        <Row><Button tone={mode === "chat" ? "active" : ""} disabled={locked} click={() => switchTo("chat")}>L1　对话</Button>
          <Button tone={mode === "dev" ? "active" : ""} disabled={locked} click={() => switchTo("dev")}>开发　R1</Button></Row>
        {mode === "dev" && <div className="sub project">{state.workspace ? "~/"+state.workspace+" · 读文件无需审批" : "请在设置中选择项目"}</div>}
      </div>}
      <div className="transcript">
        <div ref={feed} className="feed" role="log" aria-label="消息记录">
          <div ref={items} className="messages">
            {offset + 16 < state.total && !state.busy && <Row>
              <Button tone="subtle" click={() => refresh(offset + 16)}>更早的消息</Button></Row>}
            {!state.total && !state.busy && <div className="intro"><b>{mode === "chat" ? "想聊点什么？" : "一起改点代码？"}</b>
              <div className="blank"/>{mode === "chat" ? "会附上当前游戏信息。按 X 截图，按 Y 说话。" : "读代码、改文件、跑测试。修改和命令由你逐次确认。"}</div>}
            {state.messages.map((m, i) => <Bubble key={(state.total - offset - state.messages.length + i) + m.role} m={m} gameId={game?.id} />)}
            {!!state.partial && <div className="msg"><strong>2P</strong>{state.partial}▌</div>}
            {!!state.status && <small>{state.status}</small>}
            {offset > 0 && !state.busy && <Row>
              <Button tone="subtle" click={() => refresh(Math.max(0,offset - 16))}>较新的消息</Button></Row>}
          </div>
        </div>
        {(away || offset > 0) && <div className="jump"><Button tone="subtle" click={() => offset ? refresh() : latest()}>回到最新 ↓</Button></div>}
      </div>
      {!expanded && <div className="composer">
        {shot && <div className={zoom ? "attachment zoom" : "attachment"}>
          <Row><Button tone="thumb" click={() => setZoom(!zoom)}>
            <img className="preview" src={shot.src} alt="待发送的截图" />
            <span>{zoom ? "收起预览" : "放大预览"} · 仅本轮</span>
          </Button>
          <Button tone="remove" click={() => run({op:"remove"})}>移除</Button></Row>
        </div>}
        {!ready && !state.busy && !recording && <Row><Button tone="active" click={() => setPage("settings")}>设置模型和项目</Button></Row>}
        {working === "transcribe" ? <div className="warn">
          {state.localVoice ? "本机 Whisper 正在转写…" : "OpenAI 正在转写…"}
        </div> : recording ? <>
          <div className="warn">{capped ? "录音已停止 · 等待确认" : "● 录音中 · 最长 30 秒"}<br/>{state.localVoice ? "使用本机 Whisper 转写" : "确认转写后录音发给 OpenAI"}，文字只填入草稿。</div>
          <Row><Button click={() => run({op:"discard"})}>B 丢弃</Button>
            <Button click={voice} tone="active">Y 转写</Button></Row>
        </> : <>
          {connected && <Button tone="usage" click={() => openBrowser()}>使用 ChatGPT 订阅 · 管理用量 ↗</Button>}
          <Entry value={text} change={edit} hint={state.busy ? "补充要求…" : "输入消息…"} />
          {!state.busy ?
            <Row><Button click={capture} disabled={!game || !!working}>{shot ? "X 重截" : "X 截图"}</Button>
              <Button click={voice} disabled={!!working}>Y 语音</Button>
              <Button tone="active" disabled={!text.trim() && !shot} click={() => send()}>发送</Button></Row>
          : <>
            <Row><Button disabled={!text.trim()} click={() => send("steer")}>插话</Button>
              <Button disabled={!text.trim()} click={() => send("queue")}>排队</Button>
              <Button tone="active" click={() => run({op:"abort"})}>停止</Button></Row>
            <small>待处理 {state.queued} 条 · 收起侧栏后继续</small>
          </>}
        </>}
      </div>}
    </>}
    </div>
  </Focusable>;
}

export default definePlugin(() => {
  const listener = addEventListener<[Phase]>("phase", phase => {
    if (!isOpen) toaster.toast({ title: "2P", body: phases[phase], duration: 3200 });
  });
  return {
    name: "2P",
    icon: <img src={art("idle")} width={24} height={24} alt="2P" />,
    content: <Panel />,
    onDismount() {
      removeEventListener("phase", listener);
      picture = undefined;
      drafts.chat = drafts.dev = "";
    },
  };
});
