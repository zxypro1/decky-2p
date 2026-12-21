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
  return <Focusable className="row" flow-children="horizontal">{children}</Focusable>;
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

export function Settings({ state, run, back }: {
  state: State; run: (req: Command) => void; back: () => void;
}) {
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
      <b>等待 ChatGPT 授权</b>
      <p>请在这台 Deck 的浏览器中登录，允许 2P 使用订阅。完成后重新打开侧栏。</p>
      <small>临时链接 5 分钟内有效，仅限本机使用。请勿分享。</small>
      <Row><Button tone="login" click={() => openBrowser(auth.link)}>重新打开浏览器</Button></Row>
      <Row><Button tone="subtle" click={() => setReveal(!reveal)}>{reveal ? "收起链接" : "查看本机登录链接"}</Button></Row>
      {reveal && <div className="code">{auth.link}</div>}
      <Row><Button click={() => run({op:"chatgpt_cancel"})}>取消登录</Button></Row>
    </> : <b>{{verify:"正在验证 ChatGPT 账号…", models:"正在获取可用模型…", logout:"正在退出 ChatGPT…"}[auth.action]}</b>}
  </div>;
  if (plan && auth.welcome && account?.allowed) return <div role="dialog" className="pad">
    <b>已授权使用 ChatGPT 订阅</b>
    <p>选好模型并保存后，2P 的对话和开发请求将消耗你的订阅额度或已允许使用的点数。可以在 ChatGPT 设置里查看和限制用量。</p>
    <Row><Button tone="active" click={() => run({op:"chatgpt_welcome"})}>知道了</Button></Row>
    <Button tone="subtle" click={() => openBrowser()}>管理用量 ↗</Button>
  </div>;
  const save = () => run({op:"settings", provider, effort, workspace:project,
    ...(plan ? {account:account?.id, model:chosen?.id} : {key, base, model, forget})});
  return <>
    <Row><Button click={back}>返回</Button>
      <Button tone="active" disabled={plan && (!account?.allowed || !chosen)} click={save}>保存</Button></Row>
    <div className="title">模型服务</div>
    <Picker names={names} index={names.indexOf(provider)} change={i => choose(names[i])} />
    {plan ? <>
      {account && <Picker names={accounts.map(a => a.label + (a.id === auth.active && a.allowed && state.provider === "ChatGPT" ? " · 当前" : ""))}
        index={accounts.indexOf(account)} change={i => {setSelected(accounts[i].id); setModel(""); setConfirm(false);}} />}
      {auth.notice && (!auth.focus || account?.id === auth.focus) && <div className="tag">{auth.notice}</div>}
      {account?.allowed ? <>
        <div className="title">订阅模型</div>
        {chosen && <Picker names={models.map(m => m.name)} index={models.indexOf(chosen)} change={i => setModel(models[i].id)} />}
        <Row><Button click={() => run({op:"chatgpt_models", account:account.id})}>刷新模型</Button>
          <Button tone="subtle" click={() => openBrowser()}>管理用量 ↗</Button></Row>
        <small>使用 ChatGPT 订阅，额度不足时停止。</small>
      </> : <div className="pad">
        <b>使用 ChatGPT 订阅</b>
        <p>在这台 Deck 上通过浏览器授权。对话和开发使用订阅额度，无需填写 API Key。</p>
        <Row><Button tone="login" click={() => connect(account?.id)}>{account?.signed ? "授权使用订阅" : "使用 ChatGPT 继续"}</Button></Row>
        <small>登录凭据仅保存在本机，未加密。</small>
      </div>}
      {account && <Row>
        <Button click={() => connect()}>添加账号</Button>
        {account.allowed && <Button click={() => connect(account.id)}>重新登录</Button>}
        {account.signed && <Button click={() => setConfirm(true)}>退出账号</Button>}
      </Row>}
      {confirm && <div className="pad">退出会清除本机登录凭据，保留对应的历史。
        <Row><Button click={() => setConfirm(false)}>取消</Button>
          <Button tone="active" click={() => run({op:"chatgpt_logout", account:account.id})}>确认退出</Button></Row></div>}
      {!account?.allowed && <Row><Button tone="subtle" click={() => choose("OpenAI")}>改用 OpenAI API Key</Button></Row>}
      <small>{state.localVoice ? "语音使用本机 Whisper。" : "语音转写需另配 OpenAI API Key 或本机 Whisper。"}</small>
    </> : <>
    {provider === "OpenAI" && auth && <Row><Button tone="subtle" click={() => choose("ChatGPT")}>使用 ChatGPT 订阅</Button></Row>}
    {provider === "Compatible" && <>
      <Entry hint="http://127.0.0.1:11434/v1" value={base} change={setBase} />
      <div className="sub">OpenAI 兼容接口。地址变更后需重新填密钥。</div>
    </>}
    <Entry hint="模型 ID" value={model} change={setModel} />
    <Entry hint={known ? "已保存 · 留空保留" : "API Key"} value={key} secret change={v => {setKey(v);setForget(false);}} />
    {known && <Button tone="subtle" click={() => {setForget(!forget);setKey("");}}>{forget ? "保存后移除密钥 · 撤销" : "移除此服务的密钥"}</Button>}
    <div className="sub">密钥保存在本机 2P 设置目录，未加密。{state.localVoice ? "语音使用本地 Whisper。" : "语音转写单独使用 OpenAI API。"}</div>
    </>}
    {provider !== "Claude" && (!plan || account?.allowed) && <>
      <div className="title">推理强度</div>
      <Row>{["", "low", "medium", "high"].map((value, i) =>
        <Button key={i} tone={effort === value ? "active" : ""} click={() => setEffort(value)}>{["默认", "低", "中", "高"][i]}</Button>)}</Row>
      <small>推理强度需模型支持。遇到兼容问题请选择默认。</small>
    </>}
    <div className="title">开发项目</div>
    <Entry hint="Projects/demo" value={project} change={setProject} />
    <div className="sub">填家目录下已有的项目文件夹。开发模式会将项目指令、读取的源码和工具结果发给所选服务。命令以当前用户运行，可访问整个主机。</div>
    <Row><Button click={() => run({ op: "check" })}>离线自检 · 临时写入</Button></Row>
  </>;
}
