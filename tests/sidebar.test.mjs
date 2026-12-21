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
            if (state.chatgpt) {
              if (req.op === "chatgpt_login") Object.assign(state.chatgpt, {
                link:"http://127.0.0.1:1455/start/demo_1", action:"login", focus:"",
              });
              if (req.op === "chatgpt_cancel") Object.assign(state.chatgpt, {action:"", link:""});
              if (req.op === "chatgpt_welcome") state.chatgpt.welcome = false;
              if (req.op === "settings" && req.provider === "ChatGPT") {
                state.provider = req.provider;
                state.profiles.ChatGPT.model = req.model;
                Object.assign(state.chatgpt, {active:req.account, focus:null});
              }
            }
            if (state.voice) {
              if (req.op === "voice_download") state.voice.downloading = req.model;
              if (req.op === "voice_cancel") state.voice.downloading = "";
              if (req.op === "voice_set" && req.language) state.voice.language = req.language;
              if (req.op === "voice_set" && req.device) state.voice.device = req.device;
              if (req.op === "voice_delete") state.voice.installed = state.voice.installed.filter(m=>m!==req.model);
            }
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

test("ChatGPT browser handoff, remount, model selection and logout confirmation", async t => {
  const before = structuredClone(state);
  const opened = [];
  window.SteamClient = { WebChat: {OpenURLInClient(url, pid, external) { opened.push([url,pid,external]); }} };
  state.provider = "OpenAI";
  state.mode = "chat";
  state.profiles = {ChatGPT: {model:"", hasKey:false, base:""}, OpenAI:{model:"mock",hasKey:false,base:""}};
  state.chatgpt = {action:"",link:"",notice:"",welcome:false,focus:null,accounts:[]};
  const plugin = (await import("../dist/index.js")).default();
  let view;
  const mount = async () => act(async () => { view = renderer.create(plugin.content); });
  const button = name => view.root.findAllByType("button").find(x => x.children.join("") === name);
  const click = async name => act(async () => {
    assert(button(name),name);
    assert(!button(name).props.disabled);
    await button(name).props.onClick();
  });
  t.after(async () => {
    await act(async () => view.unmount());
    plugin.onDismount();
    delete window.SteamClient;
    delete state.chatgpt;
    Object.assign(state,before);
  });
  await mount();
  await click("设置模型和项目");
  assert(button("保存").props.disabled);
  assert(!view.root.findAllByType("entry").some(e=>e.props.bIsPassword));
  await click("改用 OpenAI API Key");
  assert(view.root.findAllByType("entry").some(e=>e.props.bIsPassword));
  await click("使用 ChatGPT 订阅");
  await click("使用 ChatGPT 继续");
  assert.deepEqual(opened[0], ["http://127.0.0.1:1455/start/demo_1",0,true]);
  await click("取消登录");
  await click("使用 ChatGPT 继续");
  await act(async () => view.unmount());
  state.chatgpt = {action:"", focus:"acct", link:"", welcome:true, accounts:[
    {id:"acct", label:"1", allowed:true, signed:true, models:[{id:"a",name:"First"},{id:"b",name:"Second"}]},
  ]};
  await mount();
  await click("知道了");
  const next = view.root.findAllByType("button").filter(b=>b.children.includes("›")).at(-1);
  await act(async () => next.props.onClick());
  await click("保存");
  const command = commands.at(-1);
  assert.equal(command.account,"acct");
  assert.equal(command.model,"b");
  assert.equal(command.provider,"ChatGPT");
  assert(!("key" in command));
  assert(!button("设置模型和项目"));
  await click("使用 ChatGPT 订阅 · 管理用量 ↗");
  assert.equal(opened.at(-1)[0],"https://chatgpt.com/settings/usage");
  await click("更多");
  await click("设置");
  await click("退出账号");
  assert.notEqual(commands.at(-1).op,"chatgpt_logout");
  await click("确认退出");
  assert.equal(commands.at(-1).op,"chatgpt_logout");
});

test("Y opens voice setup, handles cancellation and preserves draft and manual screenshot", async t => {
  commands.length = 0;
  state.voice = {source:"base", ready:false, available:true, installed:[], language:"zh", device:"cpu",
                 sizes:{base:59707625,small:190085487}, received:0, downloading:"", notice:"",error:""};
  const plugin = (await import("../dist/index.js")).default();
  let view;
  await act(async () => { view = renderer.create(plugin.content); });
  t.after(async () => {
    await act(async () => view.unmount());
    delete state.voice;
    plugin.onDismount();
  });
  const press = button => act(async () => view.root.findByProps({className:"twoP"}).props.onButtonDown({
    detail:{button}, preventDefault() {}, stopPropagation() {},
  }));
  const click = (label,index=0) => act(async () => {
    const b = view.root.findAllByType("button").filter(c=>c.children.join("")===label)[index];
    assert(b,label);
    assert(!b.props.disabled);
    await b.props.onClick();
  });
  await act(async () => view.root.findByType("entry").props.onChange({target:{value:"saved"}}));
  await press(3);
  await press(4);
  assert(!commands.some(c=>c.op==="record"));
  await click("下载并启用");
  assert.equal(commands.at(-1).model,"base");
  assert.equal(view.root.findByProps({role:"progressbar"}).props["aria-valuenow"],0);
  await click("取消下载");
  assert.equal(commands.at(-1).op,"voice_cancel");
  await click("自动");
  assert.equal(commands.at(-1).language,"auto");
  await click("Vulkan 优先");
  assert.equal(commands.at(-1).device,"vulkan");
  state.voice.installed = ["base"];
  state.voice.ready = true;
  await press(2);
  assert.equal(view.root.findByType("entry").props.value,"saved");
  assert.equal(view.root.findAllByType("img").length,2);
  await press(4);
  assert.equal(commands.at(-1).op,"record");
  await press(2);
  assert.equal(commands.at(-1).op,"discard");
  await click("更多");
  await click("语音设置");
  await click("删除模型");
  assert.notEqual(commands.at(-1).op,"voice_delete");
  await click("确认删除");
  assert.equal(commands.at(-1).op,"voice_delete");
  await press(2);
  await click("设置");
  const input = () => view.root.findAllByType("entry").find(c=>c.props.bIsPassword);
  await act(async()=>input().props.onChange({target:{value:"temporary"}}));
  await click("语音设置");
  await press(2);
  assert.equal(input().props.value,"temporary");
  assert(!commands.some(c=>c.op==="send"));
});
