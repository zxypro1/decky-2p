import { useEffect, useRef, useState } from "react";
import { Focusable } from "@decky/ui";
import { listScreenshots, screenshotGame } from "./api";
import type { AlbumImage, Attachment, Command, Game, ScreenshotPage } from "./api";
import { Button, Row } from "./controls";

const limit = 4;
type Choice = Pick<AlbumImage, "id" | "game">;
type View = { data?: ScreenshotPage; filter?: string; error?: string };

export function useGallery(full: boolean) {
  const [view, setView] = useState<View>();
  const [selected, setSelected] = useState<Choice[]>([]);
  const columns = full ? 3 : 2;
  function load(page: number, filter?: string, refresh = false) {
    const next = { filter };
    setView(next);
    const finish = (data?: ScreenshotPage, error?: string) =>
      setView(current => current === next ? { filter, data, error } : current);
    void listScreenshots({ op: "screenshots", page, size: columns * 2, refresh, filter }).then(
      r => finish(r.screenshots, r.error),
      () => finish(undefined, "无法打开 Steam 相册，请重试")
    );
  }
  function turn(delta: number) {
    if (!view?.data) return;
    const page = view.data.page + delta;
    if (page >= 0 && page < view.data.pages) load(page, view.filter);
  }
  function toggle({ id, game }: Choice) {
    setSelected(previous => previous.some(item => item.id === id)
      ? previous.filter(item => item.id !== id)
      : previous.length < limit ? [...previous, { id, game }] : previous);
  }
  return {
    view, selected, toggle, turn, load,
    open: (shot?: Attachment) => {
      setSelected(shot?.items?.map(({ id, game }) => ({ id, game })) ?? []);
      load(0, undefined, true);
    },
    clear: () => setSelected([]),
    close: () => { setView(undefined); setSelected([]); },
  };
}

const date = new Intl.DateTimeFormat("zh-CN", {
  year: "2-digit", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
});

export function Gallery({ gallery, game, busy, cancel, run }: {
  gallery: ReturnType<typeof useGallery>; game?: Game; busy: boolean;
  cancel: () => void; run: (command: Command) => void;
}) {
  const { view, selected, turn, load } = gallery;
  const data = view?.data;
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = grid.current;
    if (!el || (!data && !view?.error)) return;
    el.scrollTop = 0;
    const next = el.querySelector<HTMLButtonElement>(".albumCard:not(.Disabled)") ??
      el.parentElement?.querySelector<HTMLButtonElement>(".albumBack");
    next?.focus({ preventScroll: true });
  }, [data, view?.error]);
  function confirm() {
    if (!selected.length || busy) return;
    const names = Object.fromEntries(selected.map(s => [s.game, screenshotGame(s.game)]));
    run({ op: "attach_screenshots", ids: selected.map(s => s.id), names });
  }
  if (!view) return null;
  return <div className="gallery">
    <div className="albumHeader">
      <Button tone="subtle albumBack" disabled={busy} click={cancel}>B 返回</Button>
      <b>本地截图{data && " · " + data.total}</b>
      {(game || view.filter) && <Button tone={view.filter ? "active" : "subtle"} disabled={busy}
        click={() => load(0, view.filter ? undefined : game?.id)}>{view.filter ? "全部游戏" : "只看当前"}</Button>}
    </div>
    <div className="albumGrid" ref={grid}>
      {view.error ? <><div className="warn">{view.error}</div>
        <Button click={() => load(0, view.filter, true)}>重试</Button></>
      : !data ? <small>正在读取 Steam 截图…</small>
      : !data.items.length ? <div className="intro">
        <b>{view.filter ? "当前游戏还没有截图" : "本机还没有 Steam 截图"}</b>
        <p>游戏中按 Steam + R1 截图，再打开这里。</p>
      </div>
      : <Focusable className="albumTiles" flow-children="grid">
        {data.items.map(item => {
          const order = selected.findIndex(s => s.id === item.id);
          const name = screenshotGame(item.game);
          return <Button key={item.id} tone={"albumCard" + (order >= 0 ? " checked" : "")}
            disabled={busy || (order < 0 && selected.length >= limit)} click={() => gallery.toggle(item)}>
            <span className="albumFrame">
              {item.thumb ? <img src={item.thumb} alt="" /> : <span>无缩略图</span>}
              {order >= 0 && <b>{order + 1}</b>}
            </span>
            <span className="albumName" title={name}>{name}</span>
            <small>{date.format(item.time)}</small>
          </Button>;
        })}
      </Focusable>}
    </div>
    {data && data.pages > 1 && <Row>
      <Button tone="subtle" disabled={busy || !data.page} click={() => turn(-1)}>L2 上页</Button>
      <small>{data.page + 1} / {data.pages}</small>
      <Button tone="subtle" disabled={busy || data.page + 1 >= data.pages} click={() => turn(1)}>下页 R2</Button>
    </Row>}
    <Row>
      <Button tone="subtle albumClear" disabled={busy || !selected.length} click={gallery.clear}>清空</Button>
      <Button tone="active albumConfirm" disabled={busy || !selected.length} click={confirm}>
        {selected.length ? "加入对话 · " + selected.length + "/" + limit : "A 选图 · 最多 4 张"}
      </Button>
    </Row>
  </div>;
}

export function AlbumPreview({ items, zoom, setZoom, edit, remove, busy }: {
  items: AlbumImage[]; zoom?: AlbumImage; setZoom: (value?: AlbumImage) => void;
  edit: () => void; remove: () => void; busy: boolean;
}) {
  return <Row>
    {items.map((item, i) => <Button key={item.id} tone={"albumThumb" + (zoom === item ? " checked" : "")}
        click={() => setZoom(zoom === item ? undefined : item)}>
      <img src={item.src} alt={"预览截图 " + (i + 1)} />
    </Button>)}
    <Button tone="subtle albumEdit" disabled={busy} click={edit}>调整</Button>
    <Button tone="subtle albumEdit" disabled={busy} click={remove}>{items.length === 1 ? "移除" : "清空"}</Button>
  </Row>;
}
