import { useState } from "react";
import type { Command, State } from "./api";
import { Button, Row } from "./controls";

const names: Record<string, string> = {
  base: "Base Q5", small: "Small Q5", manual: "自备模型", cloud: "OpenAI API"
};
export function voiceLabel(state: State) {
  const v = state.voice;
  if (v?.downloading) return "正在下载 " + names[v.downloading];
  if (!v?.ready) return "待设置";
  return v.source === "cloud" ? "OpenAI 云端" : names[v.source] + " · 本机";
}

export function VoicePanel({ state, run, back }: {
  state: State; run: (req: Command) => void; back: () => void;
}) {
  const [confirm, setConfirm] = useState("");
  const v = state.voice;
  const busy = !!v.downloading;
  const cloud = v.source === "cloud";
  const pct = busy ? Math.min(100, Math.floor(100 * v.received / v.sizes[v.downloading])) : 0;
  const set = (opts: Record<string, string>) => {
    setConfirm("");
    run({op:"voice_set", ...opts});
  };
  return <>
    <Row><Button click={back}>B 返回</Button><b className="pick">语音输入</b></Row>
    <div className="voiceStatus">
      <b>{voiceLabel(state)}</b>
      <div className={v.notice ? "tag" : "sub"}>{v.notice || "按 Y 录音，再按 Y 填入草稿。B 丢弃。"}</div>
    </div>
    {v.error && <div className="warn">{v.error}</div>}
    {!v.available && <div className="warn">找不到可执行的 whisper-cli，请重新安装完整插件。</div>}
    <div className="title">本机 Whisper</div>
    <small>多语言模型从 Hugging Face 下载一次。录音留在本机，转写失败也不会上传。</small>
    {["base", "small", ...(v.installed.includes("manual") ? ["manual"] : [])].map(id => {
      const installed = v.installed.includes(id);
      const using = v.source === id && v.ready;
      const size = Math.round(v.sizes[id] / 1e6);
      return <div key={id} className={"pad voiceCard" + (using ? " selected" : "")}>
        <div className="voiceHeading">
          <b>{names[id]}</b><span>{using ? "使用中" : installed ? "已下载" : id === "base" ? "推荐" : ""}</span>
        </div>
        <div className="sub">{id === "manual" ? "whisper.bin · 手动安装" :
          size + " MB · " + (id === "base" ? "适合游戏中的短句" : "模型更大，转写更慢")}</div>
        {v.downloading === id ? <>
          <div className="voiceTrack" role="progressbar" aria-label={names[id]} aria-valuenow={pct}>
            <div style={{width:pct+"%"}} />
          </div>
          <Row><small>{pct}% · {Math.floor(v.received / 1e6)} MB</small>
            <Button disabled={v.stopping} click={() => run({op:"voice_cancel"})}>
              {v.stopping ? "取消中…" : "取消下载"}
            </Button></Row>
        </> : confirm === id ? <>
          <small>要删除 {names[id]} 吗？之后可以重新下载。</small>
          <Row><Button click={() => setConfirm("")}>保留</Button>
            <Button tone="active" click={() => { setConfirm(""); run({op:"voice_delete", model:id}); }}>确认删除</Button></Row>
        </> : <Row>
          {!using && <Button tone={id === "base" && !v.ready ? "active" : ""} disabled={busy || !v.available}
            click={() => installed ? set({model:id}) : run({op:"voice_download",model:id})}>
            {installed ? "启用" : "下载并启用"}
          </Button>}
          {installed && id !== "manual" && <Button tone="subtle" disabled={busy} click={() => setConfirm(id)}>删除模型</Button>}
        </Row>}
      </div>;
    })}
    <div className="title">本机识别语言</div>
    <Row>{[["zh","中文"],["auto","自动"],["en","English"]].map(([id,label]) =>
      <Button key={id} tone={v.language === id ? "active" : ""} disabled={busy}
        click={() => set({language:id})}>{label}</Button>)}</Row>
    <div className="title">本机推理</div>
    <Row><Button tone={v.device === "cpu" ? "active" : ""} disabled={busy} click={() => set({device:"cpu"})}>CPU · 2 线程</Button>
      <Button tone={v.device === "vulkan" ? "active" : ""} disabled={busy} click={() => set({device:"vulkan"})}>Vulkan 优先</Button></Row>
    <small>默认低优先级 CPU。Vulkan 会与游戏共享 GPU，卡顿时可切回 CPU。</small>
    <div className="title">云端转写</div>
    <small>选择后按 Y 确认转写会将录音发给 OpenAI。单独使用 API Key 计费。</small>
    <Row><Button disabled={busy || !state.profiles.OpenAI.hasKey || cloud} tone={cloud ? "active" : ""}
      click={() => set({model:"cloud"})}>{!state.profiles.OpenAI.hasKey ? "需先配置 OpenAI API Key" :
        cloud ? "正在使用 OpenAI API" : "改用 OpenAI API"}</Button></Row>
  </>;
}
