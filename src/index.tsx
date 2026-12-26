import { useEffect, useRef, useState } from "react";
import { addEventListener, definePlugin, removeEventListener, toaster, useQuickAccessVisible } from "@decky/api";
import { Focusable } from "@decky/ui";
import { art, currentGame, openBrowser, phases, rpc, screenshotGame } from "./api";
import type { AlbumImage, Attachment, Branch, Command, Message, Mode, Phase, State } from "./api";
import { Button, Entry, Row, Settings } from "./controls";
import { style } from "./style";
import { VoicePanel } from "./voice";
import { usePanelSpace, useTranscript } from "./viewport";
import { closeWindow, openWindow, useFullWindow } from "./window";
import { Rail } from "./rail";
import { FolderBrowser, useFolderBrowser } from "./folders";
import { Markdown } from "./markdown";
import { AlbumPreview, Gallery, useGallery } from "./gallery";

const drafts = { chat: "", dev: "" };
let picture: Attachment | undefined;
let openPanels = 0;
let sidebarExpanded = false;
let restoreWindowButton = false;

function Bubble({ m, gameId }: { m: Message; gameId?: string }) {
  const [open, setOpen] = useState(false);
  if (m.role === "tool" && m.screen) return <small className="screenNote">{m.text}</small>;
  if (m.role === "tool") return <div className="msg tool">
    <Button tone="subtle" click={() => setOpen(!open)}>{open ? "收起输出" : "查看工具输出"}</Button>
    {open && <div className="code">{m.text || "∅"}</div>}
  </div>;
  const tools = m.tools.filter(name => name !== "read_game_screen");
  if (m.role === "assistant" && !m.text && !tools.length) return null;
  const otherGame = !m.screenshots?.length && m.game?.id && m.game.id !== gameId ? m.game.name : "";
  return <div className={"msg " + m.role}>
    {(m.role === "assistant" || m.attached || otherGame) && <strong>
      {m.role === "user" ? "你" : "2P"}{otherGame && " · " + otherGame}
      {m.attached && (m.screenshots?.length ? " · " + m.screenshots.length + " 张截图" : " · 截图")}
      {m.tokens > 0 && <small>　{m.tokens} tokens</small>}
    </strong>}
    <Markdown text={m.text} />
    {m.screenNote && <small className="screenNote">{m.screenNote}</small>}
    {tools.length > 0 && <small>↳ {tools.join(" · ")}</small>}
  </div>;
}

function Sidebar() {
  const visible = useQuickAccessVisible();
  const full = useFullWindow();
  return full ? null : <Panel visible={visible} />;
}

function Panel({ visible, full = false }: { visible: boolean; full?: boolean }) {
  const [state, setState] = useState<State>();
  const [game, setGame] = useState(currentGame);
  const [page, setPage] = useState<"main" | "menu" | "settings" | "history">("main");
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [shot, setShot] = useState(picture);
  const [voicePage, setVoicePage] = useState(false);
  const folders = useFolderBrowser();
  const browsing = !!folders.view;
  const gallery = useGallery(full);
  const choosingShots = !!gallery.view;
  const [recording, setRecording] = useState(false);
  const [capped, setCapped] = useState(false);
  const [offset, setOffset] = useState(0);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [commands, setCommands] = useState<string[]>([]);
  const [exported, setExported] = useState("");
  const [working, setWorking] = useState("");
  const [expanded, setExpanded] = useState(!full && sidebarExpanded);
  const [zoom, setZoom] = useState<AlbumImage>();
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
  const main = (page === "main" && !voicePage && !browsing && !choosingShots) || !!approval;
  const chatView = main && !approval;
  const chatError = chatView && (error || state?.error);
  const download = state?.voice?.downloading;
  useEffect(() => {
    if (!visible || !download || state?.busy || accountAction) return;
    const timer = setInterval(() => void refresh(offset), 650);
    return () => clearInterval(timer);
  }, [visible, download, state?.busy, accountAction, offset]);
  const showing = main && visible && !!state;
  const stage = usePanelSpace(!full && visible && !!state && (main || voicePage || browsing || choosingShots));
  useEffect(() => { if (stage.current) stage.current.scrollTop = 0; }, [voicePage, page, approval?.id, browsing, choosingShots]);
  // Steam cannot restore the old focus node once Quick Access has remounted.
  useEffect(() => {
    if (full || !showing || !restoreWindowButton) return;
    const button = stage.current?.querySelector<HTMLButtonElement>(".enlarge");
    const view = button?.ownerDocument.defaultView;
    if (!button || !view) return;
    const frame = view.requestAnimationFrame(() => {
      if (!button.isConnected) return;
      restoreWindowButton = false;
      button.focus({ preventScroll: true });
    });
    return () => view.cancelAnimationFrame(frame);
  }, [full, showing, stage]);
  const { feed, items, latest, away } = useTranscript(showing, approval?.id, offset, mode);
  useEffect(() => {
    if (approval || chatError) setZoom(undefined);
  }, [approval?.id, chatError]);

  function edit(value: string) {
    if (mode) drafts[mode] = value;
    setText(value);
  }
  useEffect(() => { if (mode) setText(drafts[mode]); }, [mode]);
  function attach(value?: Attachment) {
    setZoom(undefined);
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
    if (!visible) return;
    ++openPanels;
    void refresh();
    setGame(currentGame());
    const timer = setInterval(() => {
      const next = currentGame();
      setGame(last => last?.id === next?.id && last?.name === next?.name ? last : next);
    }, 2000);
    return () => {
      clearInterval(timer);
      --openPanels;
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
      if (result.attachment) { gallery.close(); attach(result.attachment); setPage("main"); }
      if (["send", "select", "settings", "queue", "steer"].includes(req.op)) latest();
      if (["remove", "settings", "select", "send"].includes(req.op)) attach();
      setExported(result.exported || "");
      if (req.op === "tree") {
        setBranches(result.tree || []);
        setCommands(result.resources || []);
        setPage("history");
      } else if (["settings", "select", "send"].includes(req.op)) setPage("main");
      if (mode && ["send", "steer", "queue"].includes(req.op) && req.text === drafts[mode]) edit("");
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
  const rootClass = full ? "twoP full" : "twoP";
  if (!state) return <div className={rootClass}><style>{style}</style>
    <div className="pad">{error || "正在连接 2P…"}
      <Button click={() => void refresh()}>重试</Button>
      {full && <Button click={closeWindow}>返回侧栏</Button>}
    </div></div>;
  const profile = state.profiles[state.provider];
  const plan = state.provider === "ChatGPT";
  const connected = plan && state.chatgpt.accounts.some(a => a.id === state.chatgpt.active && a.allowed &&
    a.models.some(m => m.id === profile.model));
  const ready = (connected || profile.hasKey || state.provider === "Compatible") && (mode === "chat" || !!state.workspace);
  const locked = state.busy || recording || !!working;
  const canSend = visible && main && !approval && !accountAction && !locked && (!!text.trim() || !!shot);
  const switchTo = (next: Mode) => {
    if (locked || accountAction) return;
    if (mode === next) back();
    else { setVoicePage(false); void run({ op: "settings", mode: next }); }
  };
  function send(op = "send") {
    if (pending.current || (!text.trim() && !shot)) return;
    if (!state?.busy && text.trim() === "/new") { edit(""); void run({ op: "select" }); return; }
    if (!state?.busy && text.trim() === "/tree") { edit(""); void run({ op: "tree" }); return; }
    void run({ op, text, attachment: shot?.id });
  }
  const openVoice = () => { setError(""); setVoicePage(true); };
  const voice = () => {
    if (!recording && state.voice && !state.voice.ready) openVoice();
    else void run({ op: recording ? "transcribe" : "record" });
  };
  const openGallery = () => {
    if (locked || accountAction || approval) return;
    setError("");
    setZoom(undefined);
    setVoicePage(false);
    gallery.open(shot);
  };
  const closeGallery = () => { if (!pending.current) { gallery.close(); setError(""); } };
  const chooseProject = () => {
    if (locked || accountAction) return;
    setError("");
    folders.open(state.workspace, workspace => {
      if (workspace !== state.workspace) void run({ op: "settings", workspace });
    });
  };
  const back = () => {
    if (voicePage) { setVoicePage(false); setError(""); return; }
    if (accountAction) return;
    if (accountFocus != null) void run({op: "chatgpt_dismiss"});
    setPage("main");
    setError("");
  };
  const expand = () => {
    sidebarExpanded = !expanded;
    setExpanded(sidebarExpanded);
  };
  const enlarge = () => {
    if (pending.current || recordingRef.current) return;
    try {
      openWindow(<Panel full visible />);
      restoreWindowButton = true;
    }
    catch { setError("无法打开全屏，请重新打开 2P 后再试"); }
  };
  const menu = () => { setZoom(undefined); setPage("menu"); };
  const canExpand = !full && !recording && !working && !approval;
  const gameTitle = game ? game.name + "  #" + game.id : "未检测到运行中的游戏";
  const phase = chatView && working ? "处理中…" : phases[state.phase];
  const title = approval ? "等待确认" : choosingShots ? "本地截图" : browsing ? "选择开发项目" : voicePage ? "语音输入" : page === "history" ? "会话历史"
    : page === "settings" ? "设置" : page === "menu" ? "更多" : mode === "dev" ? "开发" : "对话";
  return <Focusable className={rootClass} flow-children={full ? "row" : "column"}
    actionDescriptionMap={main && !approval ? {
      ...(zoom ? { 2: "收起预览", ...(shot?.items && shot.items.length > 1 ? { 7: "上一张", 8: "下一张" } : {}) }
        : { 7: "上翻", 8: "下翻", ...(full ? { 2: "返回侧栏" } : { 16: expanded ? "收起" : "展开对话" }) }),
      ...(canSend ? { 14: "发送" } : {}),
    } : {}}
    onMenuButton={canSend ? e => {
      if (e.detail?.is_repeat) return;
      e.stopPropagation();
      e.preventDefault();
      send();
    } : undefined}
    onButtonDown={e => {
      const button = e.detail.button;
      if (!visible || e.detail.is_repeat) return;
      const scroll = !main && (voicePage || full) ? stage.current : feed.current;
      if (choosingShots && !approval) {
        if (button === 2) closeGallery();
        else if ((button === 7 || button === 8) && !working) gallery.turn(button === 7 ? -1 : 1);
        else return;
      } else if (browsing && !approval) {
        if (button === 2) folders.up();
        else if (button === 7 || button === 8) folders.turn(button === 7 ? -1 : 1);
        else return;
      } else if (zoom && main && !approval && (button === 7 || button === 8)) {
        if (shot?.items) {
          const list = shot.items;
          setZoom(list[(list.indexOf(zoom) + (button === 7 ? -1 : 1) + list.length) % list.length]);
        }
      } else if ((button === 7 || button === 8) && scroll) {
        const step = Math.max(48, scroll.clientHeight - 50);
        scroll.scrollBy(0, button === 7 ? -step : step);
      } else if (voicePage && !approval) {
        if (button !== 2) return;
        back();
      } else if (button === 2 && recording) void run({ op: "discard" });
      else if (button === 2 && page !== "main" && !approval) back();
      else if (button === 2 && zoom) setZoom(undefined);
      else if (button === 2 && full && !working) closeWindow();
      else if (page !== "main" || approval || working) return;
      else if ((button === 16 || (button === 2 && expanded)) && canExpand) expand();
      else if (button === 13 && !locked) menu();
      else if (button === 4 && !state.busy) voice();
      else if (button === 5 || button === 6) switchTo(button === 5 ? "chat" : "dev");
      else if (button === 14 && canSend) send();
      else return;
      e.stopPropagation();
      e.preventDefault();
    }}>
    <style>{style}</style>
    {full && <Rail state={state} disabled={locked || !!accountAction || !!approval || browsing || choosingShots}
      section={choosingShots ? "screenshots" : voicePage ? "voice" : page} switchTo={switchTo}
      pick={target => {
        setZoom(undefined);
        if (target === "screenshots") openGallery();
        else if (target === "voice") openVoice();
        else {
          setVoicePage(false);
          if (target === "settings" || target === "menu") setPage(target);
          else void run({ op: target });
        }
      }} gameTitle={gameTitle} hasGame={!!game} />}
    <Focusable className="workspace" flow-children="column">
    {full && <div className="wideTop">
      <div className="identity">
        <div><b>{title}</b><em>{phase}</em></div>
        <div className="tag">{mode === "dev" ? (state.workspace ? "~/" + state.workspace + " · 读文件无需审批" : "尚未选择项目") : gameTitle}</div>
      </div>
      {mode === "dev" && main && !approval && state.workspace &&
        <Button tone="exit" disabled={locked} click={chooseProject}>切换项目</Button>}
      <Button tone="exit" disabled={recording || !!working} click={closeWindow}>
        {main && !zoom && !recording ? "B　返回侧栏" : "返回侧栏"}
      </Button>
    </div>}
    <div ref={stage} className={main ? "stage" : choosingShots ? "page galleryPage" : browsing ? "page folderPage" : voicePage ? "page voicePage" : "page"}
      data-chat={chatView || undefined} data-expanded={chatView && expanded || undefined}>
    {!full && !browsing && !choosingShots && <div className="top">
      <img src={art(state.phase)} alt="2P" />
      <div className="identity">
        <div><b>{main ? (expanded && !approval ? title : "2P") : "PLAYER TWO"}</b><em>{phase}</em></div>
        <div className="tag" title={gameTitle}>{!game && chatView ? "未运行游戏" : gameTitle}</div>
      </div>
      {main && <div className="topActions"><Row>
        {!approval && <Button tone="quiet" disabled={!canExpand} click={expand}>{expanded ? "收起" : "展开"}</Button>}
        <Button tone="quiet enlarge" disabled={recording || !!working} click={enlarge}>全屏</Button>
        {!approval && <Button tone="quiet" disabled={locked} click={menu}>更多</Button>}
      </Row></div>}
    </div>}
    {!chatView && (!browsing || approval) && (error || (approval && state.error)) &&
      <div className="warn">{error || state.error}</div>}
    {!chatView && working && working !== "transcribe" && <small>处理中…</small>}
    {page === "settings" && !approval && <div style={{display: voicePage || browsing || choosingShots ? "none" : "contents"}}>
      <Settings state={state} run={run} back={back} openVoice={openVoice} openFolders={folders.open} />
    </div>}
    {approval ? <>
      <div className="title">{approval.name} · {approval.path}</div>
      {approval.name === "bash" && <div className="warn">命令未隔离，可访问账户文件和网络。请逐字检查。</div>}
      <div ref={feed} className="pad feed code" dir="ltr" style={{unicodeBidi:"isolate"}}>{approval.detail}</div>
      <small>L2 / R2 浏览 · 仅批准本次</small>
      <Row><Button click={() => run({op: "decide", id: approval.id, allow: false})}>拒绝</Button>
        <Button tone="active" click={() => run({op: "decide", id: approval.id, allow: true})}>允许一次</Button></Row>
      <Button tone="subtle" click={() => run({op: "abort"})}>停止任务</Button>
    </> : choosingShots ? <Gallery gallery={gallery} game={game} busy={!!working} cancel={closeGallery} run={run} />
      : browsing ? <FolderBrowser browser={folders} />
      : voicePage ? <VoicePanel state={state} run={run} back={back} /> : page === "menu" ? <>
      <div className="pad">
        <div>{plan ? "ChatGPT 订阅" : state.provider} · {profile.model}</div>
        {plan && <Button tone="subtle" click={() => openBrowser()}>管理用量 ↗</Button>}
        <div className="sub">L2 / R2 翻页 · {!full && "R3 展开对话 · "}☰ 发送</div>
      </div>
      <Row><Button click={back}>返回</Button><Button click={() => run({op: "select"})}>新对话</Button></Row>
      <Row><Button click={() => run({op: "tree"})}>历史</Button>
        <Button click={() => setPage("settings")}>设置</Button></Row>
      <Row><Button tone="subtle" click={openVoice}>语音设置</Button></Row>
      <Button tone="subtle" disabled={locked} click={openGallery}>本地截图</Button>
      <small>浏览本机各游戏的 Steam 截图，选好后加入草稿。</small>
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
      {!full && !expanded && <div className="modes">
        <Row><Button tone={mode === "chat" ? "active" : ""} disabled={locked} click={() => switchTo("chat")}>L1　对话</Button>
          <Button tone={mode === "dev" ? "active" : ""} disabled={locked} click={() => switchTo("dev")}>开发　R1</Button></Row>
        {mode === "dev" && state.workspace && <Button tone="projectSwitch" disabled={locked} click={chooseProject}>
          <span className="project">~/{state.workspace}</span>切换项目
        </Button>}
      </div>}
      <div className="transcript">
        <div ref={feed} className="feed" role="log" aria-label="消息记录">
          <div ref={items} className="messages">
            {offset + 16 < state.total && !state.busy && <Row>
              <Button tone="subtle" click={() => refresh(offset + 16)}>更早的消息</Button></Row>}
            {!state.total && !state.busy && !chatError && <div className="intro"><b>{mode === "chat" ? "想聊点什么？" : "一起改点代码？"}</b>
              <div className="introHint">{mode === "dev" ? "读代码、改文件、跑测试。修改和命令由你逐次确认。"
                : game && state.autoScreen ? "问游戏时可自动读取当前画面。按 Y 说话。" : "按 Y 说话，按 ☰ 发送。"}</div></div>}
            {state.messages.map((m, i) => <Bubble key={(state.total - offset - state.messages.length + i) + m.role} m={m} gameId={game?.id} />)}
            {!!state.partial && <div className="msg streaming"><strong>2P</strong><Markdown text={state.partial} /></div>}
            {!!state.status && <small>{state.status}</small>}
            {chatError && <div className="warn" role="alert">{chatError}</div>}
            {offset > 0 && !state.busy && <Row>
              <Button tone="subtle" click={() => refresh(Math.max(0,offset - 16))}>较新的消息</Button></Row>}
          </div>
        </div>
        {zoom && <div className="albumZoom">
          <img className="preview" src={zoom.src} alt="待发送的截图" />
          <small>{shot?.items && shot.items.length > 1 && "L2  " + (shot.items.indexOf(zoom) + 1) + "/" + shot.items.length + "  R2 · "}
            {screenshotGame(zoom.game)} · B 收起</small>
        </div>}
        {!zoom && (away || offset > 0) && <div className="jump"><Button tone="subtle" click={() => offset ? refresh() : latest()}>
          {chatError ? "查看提示 ↓" : "回到最新 ↓"}</Button></div>}
      </div>
      <div className="composer">
        {shot && <div className={zoom ? "attachment zoom" : "attachment"}>
          <AlbumPreview key={shot.id} items={shot.items} zoom={zoom} setZoom={setZoom}
            edit={openGallery} remove={() => void run({op:"remove"})} busy={!!working} />
        </div>}
        {!ready && !state.busy && !recording && <Row>
          {mode === "dev" && !state.workspace
            ? <Button tone="active" disabled={!!working} click={chooseProject}>选择项目文件夹</Button>
            : <Button tone="active" click={() => setPage("settings")}>设置模型和项目</Button>}
        </Row>}
        {working === "transcribe" ? <div className="warn">
          {state.localVoice ? "本机 Whisper 正在转写…" : "OpenAI 正在转写…"}
        </div> : recording ? <>
          <div className="warn">{capped ? "录音已停止 · 等待确认" : "● 录音中 · 最长 30 秒"}<br/>{state.localVoice ? "使用本机 Whisper 转写" : "确认转写后录音发给 OpenAI"}，文字只填入草稿。</div>
          <Row><Button click={() => run({op:"discard"})}>B 丢弃</Button>
            <Button click={voice} tone="active">Y 转写</Button></Row>
        </> : <>
          {state.busy && <small>待处理 {state.queued} 条 · 收起侧栏后继续</small>}
          <Entry value={text} change={edit} hint={state.busy ? "补充要求…" : "输入消息…"} />
          {!state.busy ?
            <Row><Button click={voice} disabled={!!working}>Y 语音</Button>
              <Button tone="active" disabled={!canSend} click={() => send()}>☰ 发送</Button></Row>
          : <Row><Button disabled={!text.trim()} click={() => send("steer")}>插话</Button>
              <Button disabled={!text.trim()} click={() => send("queue")}>排队</Button>
              <Button tone="active" click={() => run({op:"abort"})}>停止</Button></Row>}
        </>}
      </div>
    </>}
    </div>
    </Focusable>
  </Focusable>;
}

export default definePlugin(() => {
  const listener = addEventListener<[Phase]>("phase", phase => {
    if (!openPanels) toaster.toast({ title: "2P", body: phases[phase], duration: 3200 });
  });
  return {
    name: "2P",
    icon: <img src={art("idle")} alt="2P" width={16} height={16}
      style={{ width: "1em", height: "1em", display: "block", imageRendering: "pixelated" }} />,
    content: <Sidebar />,
    onDismount() {
      removeEventListener("phase", listener);
      closeWindow();
      sidebarExpanded = false;
      restoreWindowButton = false;
      picture = undefined;
      drafts.chat = drafts.dev = "";
    },
  };
});
