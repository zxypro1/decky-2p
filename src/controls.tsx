import type { ReactNode } from "react";
import { useState } from "react";
import { DialogButton, Focusable, TextField } from "@decky/ui";
import type { Command, State } from "./api";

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

export function Settings({ state, run, back }: {
  state: State; run: (req: Command) => void; back: () => void;
}) {
  const [provider, setProvider] = useState(state.provider);
  const [key, setKey] = useState("");
  const [model, setModel] = useState(state.profiles[provider].model);
  const [base, setBase] = useState(state.profiles[provider].base);
  const [project, setProject] = useState(state.workspace);
  const [effort, setEffort] = useState(state.effort);
  const [forget, setForget] = useState(false);
  const names = Object.keys(state.profiles);
  const cycle = (step: number) => {
    const name = names[(names.indexOf(provider) + step + names.length) % names.length];
    setProvider(name);
    setKey("");
    setForget(false);
    setModel(state.profiles[name].model);
    setBase(state.profiles[name].base);
    setEffort("");
  };
  const known = state.profiles[provider].hasKey && base === state.profiles[provider].base;
  return <>
    <Row><Button click={back}>返回</Button>
      <Button tone="active" click={() => run({ op: "settings", provider, key, base, model, effort, forget, workspace: project })}>保存</Button></Row>
    <div className="title">模型服务</div>
    <Row><Button click={() => cycle(-1)}>‹</Button><b>{provider}</b><Button click={() => cycle(1)}>›</Button></Row>
    {provider === "Compatible" && <>
      <Entry hint="http://127.0.0.1:11434/v1" value={base} change={setBase} />
      <div className="sub">OpenAI 兼容接口。地址变更后需重新填密钥。</div>
    </>}
    <Entry hint="模型 ID" value={model} change={setModel} />
    <Entry hint={known ? "已保存 · 留空保留" : "API Key"} value={key} secret change={v => {setKey(v);setForget(false);}} />
    {known && <Button tone="subtle" click={() => {setForget(!forget);setKey("");}}>{forget ? "保存后移除密钥 · 撤销" : "移除此服务的密钥"}</Button>}
    <div className="sub">密钥保存在本机 2P 设置目录，未加密。{state.localVoice ? "语音使用本地 Whisper。" : "语音转写单独使用 OpenAI API。"}</div>
    {provider !== "Claude" && <>
      <div className="title">推理强度</div>
      <Row>{["", "low", "medium", "high"].map((value, i) =>
        <Button key={i} tone={effort === value ? "active" : ""} click={() => setEffort(value)}>{["默认", "低", "中", "高"][i]}</Button>)}</Row>
      <small>只有支持 reasoning_effort 的模型才能调整。</small>
    </>}
    <div className="title">开发项目</div>
    <Entry hint="Projects/demo" value={project} change={setProject} />
    <div className="sub">填家目录下已有的项目文件夹。开发模式会将项目指令、读取的源码和工具结果发给所选服务。命令以当前用户运行，可访问整个主机。</div>
    <Row><Button click={() => run({ op: "check" })}>离线自检 · 临时写入</Button></Row>
  </>;
}
