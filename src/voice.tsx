import { useStrings } from "./i18n";
import { useState } from "react";
import type { Command, State } from "./api";
import { Button, Row } from "./controls";

export function VoicePanel({ state, run, back }: {
  state: State; run: (req: Command) => void; back: () => void;
}) {
  const { t, notice } = useStrings();
  const names: Record<string, string> = {
    base: "Base Q5", small: "Small Q5", manual: t("Custom model"), cloud: "OpenAI API"
  };
  const [confirm, setConfirm] = useState("");
  const v = state.voice;
  const busy = !!v.downloading;
  const cloud = v.source === "cloud";
  const label = busy ? t("Downloading {model}", { model: names[v.downloading] })
    : !v.ready ? t("Needs setup") : cloud ? t("OpenAI cloud") : t("{model} · local", { model: names[v.source] });
  const pct = busy ? Math.min(100, Math.floor(100 * v.received / v.sizes[v.downloading])) : 0;
  const set = (opts: Record<string, string>) => {
    setConfirm("");
    run({op:"voice_set", ...opts});
  };
  return <>
    <Row><Button click={back}>{t("B Back")}</Button><b className="pick">{t("Voice input")}</b></Row>
    <div className="voiceStatus">
      <b>{label}</b>
      <div className={v.notice ? "tag" : "sub"}>{notice(v.notice) || t("Press Y to record, then press Y again to add text to your draft. Press B to discard.")}</div>
    </div>
    {v.error && <div className="warn">{notice(v.error)}</div>}
    {!v.available && <div className="warn">{t("Executable whisper-cli not found. Reinstall the full plugin.")}</div>}
    <div className="title">{t("Local Whisper")}</div>
    <small>{t("Downloads multilingual models once from Hugging Face. Audio stays on this Deck and is never uploaded, even if transcription fails.")}</small>
    {["base", "small", ...(v.installed.includes("manual") ? ["manual"] : [])].map(id => {
      const installed = v.installed.includes(id);
      const using = v.source === id && v.ready;
      const size = Math.round(v.sizes[id] / 1e6);
      return <div key={id} className={"pad voiceCard" + (using ? " selected" : "")}>
        <div className="voiceHeading">
          <b>{names[id]}</b><span>{using ? t("Active") : installed ? t("Downloaded") : id === "base" ? t("Recommended") : ""}</span>
        </div>
        <div className="sub">{id === "manual" ? t("whisper.bin · manual install") :
          size + " MB · " + (id === "base" ? t("Good for short in-game phrases") : t("Larger model, slower transcription"))}</div>
        {v.downloading === id ? <>
          <div className="voiceTrack" role="progressbar" aria-label={names[id]} aria-valuenow={pct}>
            <div style={{width:pct+"%"}} />
          </div>
          <Row><small>{pct}% · {Math.floor(v.received / 1e6)} MB</small>
            <Button disabled={v.stopping} click={() => run({op:"voice_cancel"})}>
              {v.stopping ? t("Canceling…") : t("Cancel download")}
            </Button></Row>
        </> : confirm === id ? <>
          <small>{t("Delete {model} now? You can download it again later.", { model: names[id] })}</small>
          <Row><Button click={() => setConfirm("")}>{t("Keep")}</Button>
            <Button tone="active" click={() => { setConfirm(""); run({op:"voice_delete", model:id}); }}>{t("Confirm delete")}</Button></Row>
        </> : <Row>
          {!using && <Button tone={id === "base" && !v.ready ? "active" : ""} disabled={busy || !v.available}
            click={() => installed ? set({model:id}) : run({op:"voice_download",model:id})}>
            {installed ? t("Enable") : t("Download and enable")}
          </Button>}
          {installed && id !== "manual" && <Button tone="subtle" disabled={busy} click={() => setConfirm(id)}>{t("Delete model")}</Button>}
        </Row>}
      </div>;
    })}
    <div className="title">{t("Local language")}</div>
    <Row>{[["en",t("English")],["auto",t("Auto")],["zh",t("Chinese")]].map(([id,label]) =>
      <Button key={id} tone={v.language === id ? "active" : ""} disabled={busy}
        click={() => set({language:id})}>{label}</Button>)}</Row>
    <div className="title">{t("Local inference")}</div>
    <Row><Button tone={v.device === "cpu" ? "active" : ""} disabled={busy} click={() => set({device:"cpu"})}>{t("CPU · 2 threads")}</Button>
      <Button tone={v.device === "vulkan" ? "active" : ""} disabled={busy} click={() => set({device:"vulkan"})}>{t("Prefer Vulkan")}</Button></Row>
    <small>{t("Defaults to low-priority CPU. Vulkan shares the GPU with games, so switch back to CPU if games stutter.")}</small>
    <div className="title">{t("Cloud transcription")}</div>
    <small>{t("When selected, pressing Y to confirm transcription sends audio to OpenAI. Billed separately through your API key.")}</small>
    <Row><Button disabled={busy || !state.profiles.OpenAI.hasKey || cloud} tone={cloud ? "active" : ""}
      click={() => set({model:"cloud"})}>{!state.profiles.OpenAI.hasKey ? t("Configure an OpenAI API key first") :
        cloud ? t("Using OpenAI API") : t("Switch to OpenAI API")}</Button></Row>
  </>;
}
