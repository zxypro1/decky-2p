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
  await click("设置");
  assert.equal(view.root.findAllByType("entry").filter(i => i.props.bIsPassword).length, 1);
  await click("返回");
  await press(6);
  assert.equal(view.root.findByType("entry").props.value, "testing");
});
