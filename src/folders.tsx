import { useStrings } from "./i18n";
import { useEffect, useRef, useState } from "react";
import { listFolders } from "./api";
import type { FolderPage } from "./api";
import { Button, Row } from "./controls";

type Visit = {
  path: string;
  select: (path: string) => void;
  parents: number[];
  data?: FolderPage;
  error?: string;
};

export function useFolderBrowser() {
  const [view, setView] = useState<Visit>();
  const cancel = () => setView(undefined);
  function visit(path: string, select: Visit["select"], parents: number[], page = 0) {
    const next = { path, select, parents };
    setView(next);
    // Ignore a slow listing if the user has already gone back or cancelled.
    const finish = (data?: FolderPage, error?: string) => setView(current =>
      current === next ? { ...next, data, error } : current);
    void listFolders({ op: "folders", path, page }).then(
      r => finish(r.folders, r.error),
      () => finish(undefined, "Could not open folder. Try again.")
    );
  }
  function up() {
    if (!view?.path) return cancel();
    const parent = view.path.split("/").slice(0, -1).join("/");
    visit(parent, view.select, view.parents.slice(0, -1), view.parents[view.parents.length - 1]);
  }
  function turn(delta: number) {
    if (!view?.data) return;
    const page = view.data.page + delta;
    if (page >= 0 && page < view.data.pages) visit(view.path, view.select, view.parents, page);
  }
  function enter(name: string) {
    if (!view?.data) return;
    visit(view.path ? view.path + "/" + name : name, view.select, [...view.parents, view.data.page]);
  }
  function confirm() {
    if (!view?.data?.selectable || view.data.path !== view.path) return;
    cancel();
    view.select(view.path);
  }
  return {
    view, cancel, up, turn, enter, confirm,
    open: (path: string, select: Visit["select"]) => visit(path, select, []),
    home: () => { if (view) visit("", view.select, []); },
  };
}

export function FolderBrowser({ browser }: { browser: ReturnType<typeof useFolderBrowser> }) {
  const { t, notice } = useStrings();
  const list = useRef<HTMLDivElement>(null);
  const view = browser.view;
  const data = view?.data;
  useEffect(() => {
    const el = list.current;
    if (!el || (!data && !view?.error)) return;
    el.scrollTop = 0;
    // The previous folder button unmounts on navigation. Give the gamepad
    // a new target even in an empty folder or when a path disappeared.
    const target = el.querySelector<HTMLButtonElement>(".folderItem") ??
      el.parentElement?.querySelector<HTMLButtonElement>(data?.selectable ? ".chooseFolder" : ".btn");
    target?.focus({ preventScroll: true });
  }, [data, view?.error]);
  if (!view) return null;
  return <div className="folderBrowser">
    <Row>
      <Button tone="subtle" click={browser.cancel}>{t("Cancel")}</Button>
      <Button disabled={!view.path} click={browser.home}>{t("Home")}</Button>
      <Button disabled={!view.path} click={browser.up}>{t("Up")}</Button>
    </Row>
    <div className="folderPath" dir="ltr">{view.path ? "~/" + view.path : t("Home ~/")}</div>
    <div className="folderList" ref={list}>
      {view.error ? <div className="warn">{notice(view.error)}</div>
        : !data ? <small>{t("Opening folder…")}</small>
        : !data.names.length ? <small>{t("No subfolders to browse")}</small>
        : data.names.map(name =>
          <Button key={name} tone="folderItem" click={() => browser.enter(name)}>
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor"
              strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
              <path d="M2 6a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM2 9h20" />
            </svg>
            <span dir="auto">{name}</span><span aria-hidden>›</span>
          </Button>)}
    </div>
    {data && data.pages > 1 && <Row>
      <Button tone="subtle" disabled={!data.page} click={() => browser.turn(-1)}>{t("L2 Prev")}</Button>
      <small>{data.page + 1} / {data.pages}</small>
      <Button tone="subtle" disabled={data.page + 1 >= data.pages} click={() => browser.turn(1)}>{t("Next R2")}</Button>
    </Row>}
    <small>{data?.selectable ? t("The model can read project files. Edits and commands need approval.") : t("Open the project folder and select it. Press B to go back.")}</small>
    <Button tone="active chooseFolder" disabled={!data?.selectable} click={browser.confirm}>{t("Use this folder")}</Button>
  </div>;
}
