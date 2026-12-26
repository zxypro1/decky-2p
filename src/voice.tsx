import { useState } from "react";
import type { Command, State } from "./api";
import { Button, Row } from "./controls";

const names: Record<string, string> = {
  base: "Base Q5", small: "Small Q5", manual: "Custom model", cloud: "OpenAI API"
};
export function voiceLabel(state: State) {
  const v = state.voice;
  if (v?.downloading) return "Downloading " + names[v.downloading];
  if (!v?.ready) return "Needs setup";
  return v.source === "cloud" ? "OpenAI cloud" : names[v.source] + " · local";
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
    <Row><Button click={back}>B Back</Button><b className="pick">Voice input</b></Row>
    <div className="voiceStatus">
      <b>{voiceLabel(state)}</b>
      <div className={v.notice ? "tag" : "sub"}>{v.notice || "Press Y to record, then press Y again to add text to your draft. Press B to discard."}</div>
    </div>
    {v.error && <div className="warn">{v.error}</div>}
    {!v.available && <div className="warn">Executable whisper-cli not found. Reinstall the full plugin.</div>}
    <div className="title">Local Whisper</div>
    <small>Downloads multilingual models once from Hugging Face. Audio stays on this Deck and is never uploaded, even if transcription fails.</small>
    {["base", "small", ...(v.installed.includes("manual") ? ["manual"] : [])].map(id => {
      const installed = v.installed.includes(id);
      const using = v.source === id && v.ready;
      const size = Math.round(v.sizes[id] / 1e6);
      return <div key={id} className={"pad voiceCard" + (using ? " selected" : "")}>
        <div className="voiceHeading">
          <b>{names[id]}</b><span>{using ? "Active" : installed ? "Downloaded" : id === "base" ? "Recommended" : ""}</span>
        </div>
        <div className="sub">{id === "manual" ? "whisper.bin · manual install" :
          size + " MB · " + (id === "base" ? "Good for short in-game phrases" : "Larger model, slower transcription")}</div>
        {v.downloading === id ? <>
          <div className="voiceTrack" role="progressbar" aria-label={names[id]} aria-valuenow={pct}>
            <div style={{width:pct+"%"}} />
          </div>
          <Row><small>{pct}% · {Math.floor(v.received / 1e6)} MB</small>
            <Button disabled={v.stopping} click={() => run({op:"voice_cancel"})}>
              {v.stopping ? "Canceling…" : "Cancel download"}
            </Button></Row>
        </> : confirm === id ? <>
          <small>Delete {names[id]} now? You can download it again later.</small>
          <Row><Button click={() => setConfirm("")}>Keep</Button>
            <Button tone="active" click={() => { setConfirm(""); run({op:"voice_delete", model:id}); }}>Confirm delete</Button></Row>
        </> : <Row>
          {!using && <Button tone={id === "base" && !v.ready ? "active" : ""} disabled={busy || !v.available}
            click={() => installed ? set({model:id}) : run({op:"voice_download",model:id})}>
            {installed ? "Enable" : "Download and enable"}
          </Button>}
          {installed && id !== "manual" && <Button tone="subtle" disabled={busy} click={() => setConfirm(id)}>Delete model</Button>}
        </Row>}
      </div>;
    })}
    <div className="title">Local language</div>
    <Row>{[["en","English"],["auto","Auto"],["zh","Chinese"]].map(([id,label]) =>
      <Button key={id} tone={v.language === id ? "active" : ""} disabled={busy}
        click={() => set({language:id})}>{label}</Button>)}</Row>
    <div className="title">Local inference</div>
    <Row><Button tone={v.device === "cpu" ? "active" : ""} disabled={busy} click={() => set({device:"cpu"})}>CPU · 2 threads</Button>
      <Button tone={v.device === "vulkan" ? "active" : ""} disabled={busy} click={() => set({device:"vulkan"})}>Prefer Vulkan</Button></Row>
    <small>Defaults to low-priority CPU. Vulkan shares the GPU with games, so switch back to CPU if games stutter.</small>
    <div className="title">Cloud transcription</div>
    <small>When selected, pressing Y to confirm transcription sends audio to OpenAI. Billed separately through your API key.</small>
    <Row><Button disabled={busy || !state.profiles.OpenAI.hasKey || cloud} tone={cloud ? "active" : ""}
      click={() => set({model:"cloud"})}>{!state.profiles.OpenAI.hasKey ? "Configure an OpenAI API key first" :
        cloud ? "Using OpenAI API" : "Switch to OpenAI API"}</Button></Row>
  </>;
}
