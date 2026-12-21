import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import * as jsx from "react/jsx-runtime";
import renderer, {act} from "react-test-renderer";

globalThis.SP_REACT = React;
globalThis.SP_JSX = jsx;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.DFL = { Focusable: "focusable", DialogButton: "button", TextField: "entry" };
const state = {
  phase: "idle", mode: "chat", messages: [], total: 0, provider: "OpenAI",
  profiles: {OpenAI: {hasKey: true, model: "mock", base: ""}}, workspace: "dev",
  busy: false, effort: "", status: "", error: "", partial: "", queued: 0,
};
const events = new Map();
const commands = [];
globalThis.window = {
  SteamUIStore: {MainRunningApp: {appid: 42, display_name: "Toy game"}},
  __DECKY_SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED_deckyLoaderAPIInit: {
    connect(version, name) {
      assert.equal(name, "2P");
      return {
        _version: version, useQuickAccessVisible: () => true,
        addEventListener(k, f) { events.set(k, f); return f; },
        removeEventListener(k) { events.delete(k); },
        callable(route) {
          assert.equal(route, "request");
          return async req => {
            commands.push(req);
            const extra = {};
            if (req.op === "settings" && req.mode) state.mode = req.mode;
            if (req.op === "capture") extra.attachment = {id:"shot", game:"42", src:"data:image/png;base64,ABC"};
            if (req.op === "transcribe") extra.draft = "testing";
            return {state: {...state}, ...extra};
          };
        },
      };
    }
  }
};

test("Decky bundle, controller navigation, game context, explicit screenshot and voice", async t => {
  const plugin = (await import("../dist/index.js")).default();
  assert.equal(plugin.name, "2P");
  assert.equal(events.size, 1);
  let view;
  await act(async () => { view = renderer.create(plugin.content); });
  t.after(async () => { await act(async () => view.unmount()); plugin.onDismount(); assert.equal(events.size, 0); });
  const panel = () => view.root.findByProps({className: "twoP"});
  const press = async (button, is_repeat = false) => {
    await act(async () => panel().props.onButtonDown({
      detail: {button, is_repeat}, preventDefault() {}, stopPropagation() {},
    }));
  };
  const click = async name => {
    const b = view.root.findAllByType("button").find(b => b.children.join("") === name);
    assert(b, name);
    await act(async () => { await b.props.onClick(); });
  };
  const type = async value => act(async () => {
    view.root.findByType("entry").props.onChange({target:{value}});
  });
  assert.deepEqual(commands.map(c => c.op), ["state"]);
  assert.match(JSON.stringify(view.toJSON()), /Toy game/);
  await type("hi");
  await press(14);
  assert.equal(commands.at(-1).op, "send");
  assert.equal(commands.at(-1).game.id, "42");
  assert.equal(commands.at(-1).attachment, undefined);
  await press(6);
  assert.equal(state.mode, "dev");
  await press(3, true);
  assert(!commands.some(c => c.op === "capture"));
  await press(3);
  assert.equal(commands.at(-1).op, "capture");
  assert.equal(view.root.findAllByType("img").length, 2);
  await click("发送");
  assert.equal(commands.at(-1).attachment, "shot");
  assert.equal(commands.at(-1).game.name, "Toy game");
  assert.equal(view.root.findAllByType("img").length, 1);
  await press(4);
  assert.equal(commands.at(-1).op, "record");
  await press(4);
  assert.equal(commands.at(-1).op, "transcribe");
  assert.equal(view.root.findByType("entry").props.value, "testing");
  await press(5);
  assert.equal(state.mode, "chat");
  await click("更多");
  await click("设置");
  assert.equal(view.root.findAllByType("entry").filter(i => i.props.bIsPassword).length, 1);
  await click("返回");
  await press(6);
  assert.equal(view.root.findByType("entry").props.value, "testing");
});

test("expand keeps the draft and picture, suppresses hidden actions and preserves menu access", async t => {
  commands.length = 0;
  state.mode = "chat";
  state.messages = [
    {role: "user", text: "earlier", game: {id: "43", name: "Old game"}, tokens: 0, tools: []},
    {role: "user", text: "now", game: {id: "42", name: "Toy game"}, tokens: 0, tools: []},
  ];
  state.total = 2;
  const plugin = (await import("../dist/index.js")).default();
  let view;
  await act(async () => { view = renderer.create(plugin.content); });
  t.after(async () => { await act(async () => view.unmount()); plugin.onDismount(); });
  const press = button => act(async () => view.root.findByProps({className:"twoP"}).props.onButtonDown({
    detail: {button}, preventDefault() {}, stopPropagation() {},
  }));
  const clickButton = label => act(async () => {
    const target = view.root.findAllByType("button").find(el => el.children.includes(label));
    assert(target, label);
    await target.props.onClick();
  });
  const transcript = () => JSON.stringify(view.root.findByProps({role:"log"}).findAllByType("strong").map(s => s.children.join("")));
  assert.match(transcript(), /Old game/);
  assert.doesNotMatch(transcript(), /Toy game/);
  await act(async () => view.root.findByType("entry").props.onChange({target:{value:"keep me"}}));
  await press(3);
  const count = commands.length;
  await press(16);
  assert.equal(view.root.findAllByType("entry").length, 0);
  assert.equal(view.root.findAllByType("img").length, 1);
  assert(view.root.findByProps({role:"log"}));
  for (const button of [3,4,6,14]) await press(button);
  assert.equal(commands.length, count);
  await press(2);
  assert.equal(view.root.findByType("entry").props.value, "keep me");
  assert.equal(view.root.findAllByType("img").length, 2);
  await clickButton("展开");
  await press(16);
  assert.equal(view.root.findByType("entry").props.value, "keep me");
  const thumb = view.root.findByProps({className:"btn thumb"});
  await act(async () => thumb.props.onClick());
  assert(view.root.findByProps({className:"attachment zoom"}));
  await press(2);
  assert(view.root.findByProps({className:"attachment"}));
  await press(13);
  await clickButton("历史");
  assert.equal(commands.at(-1).op, "tree");
  await press(2);
  await clickButton("发送");
  assert.equal(commands.at(-1).attachment, "shot");
  assert.equal(commands.at(-1).text, "keep me");
});

test("resizing follows the bottom without pulling readers out of older messages", async t => {
  let scroll, resize;
  const previous = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class {
    constructor(callback) { resize = callback; }
    observe() {}
    disconnect() {}
  };
  const box = {
    clientHeight: 460, scrollHeight: 1000, y: 0,
    get scrollTop() { return this.y; },
    set scrollTop(next) { this.y = Math.min(next, this.scrollHeight - this.clientHeight); },
    addEventListener(type, cb) { if (type === "scroll") scroll = cb; },
    removeEventListener() {},
  };
  const plugin = (await import("../dist/index.js")).default();
  let view;
  t.after(async () => {
    if (view) await act(async () => view.unmount());
    plugin.onDismount();
    if (previous) globalThis.ResizeObserver = previous;
    else delete globalThis.ResizeObserver;
  });
  await act(async () => {
    view = renderer.create(plugin.content, {createNodeMock: el => {
      if (el.props.className === "feed") return box;
      if (el.props.className === "messages") return {};
      return null;
    }});
  });
  assert.equal(box.scrollTop, 540);
  await act(async () => { box.clientHeight -= 60; scroll(); resize(); });
  assert.equal(box.scrollTop, 600);
  await act(async () => { box.scrollTop = 85; scroll(); });
  await act(async () => { box.scrollHeight += 400; resize(); });
  assert.equal(box.scrollTop, 85);
  const jump = view.root.findAllByType("button").find(b => b.children.includes("回到最新 ↓"));
  await act(async () => jump.props.onClick());
  assert.equal(box.scrollTop, 1000);
});
