import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import * as jsx from "react/jsx-runtime";
import renderer, {act} from "react-test-renderer";

globalThis.SP_REACT = React;
globalThis.SP_JSX = jsx;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let modal;
globalThis.DFL = {
  Focusable: "focusable", DialogButton: "button", TextField: "entry", ModalRoot: "modal",
  showModal(element, parent, options) {
    assert.equal(modal, undefined, "only one full screen");
    assert(options.bNeverPopOut);
    let onClose;
    const ClosedPromise = new Promise(r => { onClose = r; });
    const view = renderer.create(element);
    modal = view;
    return { ClosedPromise, Close() {
      view.unmount();
      modal = undefined;
      onClose();
    }};
  }
};
const state = {
  phase: "idle", mode: "chat", messages: [], total: 0, provider: "OpenAI",
  profiles: {OpenAI: {hasKey: true, model: "mock", base: ""}}, workspace: "dev",
  busy: false, effort: "", autoScreen: true, status: "", error: "", partial: "", queued: 0,
};
const events = new Map();
const commands = [];
const notifications = [];
globalThis.window = {
  SteamUIStore: {MainRunningApp: {appid: 42, display_name: "Toy game"}},
  __DECKY_SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED_deckyLoaderAPIInit: {
    connect(version, name) {
      assert.equal(name, "2P");
      return {
        _version: version, useQuickAccessVisible: () => true,
        toaster: { toast: item => notifications.push(item.body) },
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
            if (req.op === "folders") {
              const pages = { "": [["Documents", "Projects"], ["其他"]], Projects: [["项目 A"]], "Projects/项目 A": [[]] };
              const choices = pages[req.path];
              if (!choices) return {error:"目录不存在"};
              return {folders:{path:req.path, names:choices[req.page], page:req.page,
                pages:choices.length, selectable:!!req.path}};
            }
            if (req.op === "screenshots") {
              const all = Array.from({length:7}, (_,i)=>({id:"img"+i, game:String(42 + i % 2),
                time:1700000000000-i, thumb:"data:image/jpeg;base64,THUMB"}))
                .filter(s => !req.filter || s.game === req.filter);
              const {page, size} = req;
              return {screenshots:{items:all.slice(page*size, (page+1)*size),
                total:all.length, page, pages:Math.ceil(all.length / size)}};
            }
            if (req.op === "attach_screenshots") extra.attachment = {id:"album",
              items:req.ids.map(id=>({id, game:String(42 + Number(id.slice(-1)) % 2), src:"data:image/jpeg;base64,IMG"}))};
            if (req.op === "ui_language") state.uiLanguage = req.language;
            if (req.op === "settings" && req.mode) state.mode = req.mode;
            if (req.op === "settings" && "workspace" in req) state.workspace = req.workspace;
            if (req.op === "settings" && "autoScreen" in req) state.autoScreen = req.autoScreen;
            if (req.op === "transcribe") extra.draft = "testing";
            return {state: {...state}, ...extra};
          };
        },
      };
    }
  }
};

async function attachLocalScreenshot(view) {
  for (const label of ["More", "Screenshots", null, "Attach · 1/4"]) {
    const button = view.root.findAllByType("button").find(b =>
      label ? b.children.includes(label) : b.props.className.includes("albumCard"));
    assert(button && !button.props.disabled, label || "album card");
    await act(async () => button.props.onClick());
  }
}

test("Decky bundle, controller navigation, game context, album attachment and voice", async t => {
  const plugin = (await import("../dist/index.js")).default();
  assert.equal(plugin.name, "2P");
  assert.equal(plugin.icon.props.style.width, "1em");
  assert.equal(plugin.icon.props.style.height, "1em");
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
  assert.match(JSON.stringify(view.toJSON()), /can check the game screen/);
  const composer = view.root.findByProps({className:"composer"});
  assert.deepEqual(composer.findAllByType("button").map(b => b.children.join("")), ["Y Voice","☰ Send"]);
  assert.equal(panel().props.actionDescriptionMap[14], undefined);
  await press(14);
  await type("hi");
  assert.equal(panel().props.actionDescriptionMap[14], "Send");
  await press(14, true);
  assert.deepEqual(commands.map(c => c.op), ["state"]);
  await act(async () => {
    const props = panel().props;
    const event = {detail: {button:14}, preventDefault() {}, stopPropagation() {}};
    props.onMenuButton(event);
    props.onButtonDown(event);
  });
  assert.equal(commands.filter(c => c.op === "send").length, 1);
  assert.equal(commands.at(-1).op, "send");
  assert.equal(panel().props.onMenuButton, undefined);
  assert.equal(commands.at(-1).game.id, "42");
  assert.equal(commands.at(-1).attachment, undefined);
  await press(6);
  assert.equal(state.mode, "dev");
  await press(3, true);
  assert(!commands.some(c => c.op === "capture"));
  await press(3);
  assert(!commands.some(c => c.op === "capture" || c.op === "screenshots"));
  await attachLocalScreenshot(view);
  assert.equal(view.root.findAllByType("img").length, 2);
  assert.equal(panel().props.actionDescriptionMap[14], "Send");
  await click("☰ Send");
  assert.equal(commands.at(-1).attachment, "album");
  assert.equal(commands.at(-1).game.name, "Toy game");
  assert.equal(view.root.findAllByType("img").length, 1);
  await press(4);
  assert.equal(commands.at(-1).op, "record");
  await press(14);
  assert.equal(commands.at(-1).op, "record");
  await press(4);
  assert.equal(commands.at(-1).op, "transcribe");
  assert.equal(view.root.findByType("entry").props.value, "testing");
  await press(5);
  assert.equal(state.mode, "chat");
  await click("More");
  await click("Settings");
  assert.equal(view.root.findAllByType("entry").filter(i => i.props.bIsPassword).length, 1);
  await click("Back");
  await press(6);
  assert.equal(view.root.findByType("entry").props.value, "testing");
});

test("automatic game screen setting and compact activity in the conversation", async t => {
  const before = structuredClone(state);
  state.mode = "chat";
  state.messages = [
    {role:"assistant", text:"", tools:["read_game_screen"]},
    {role:"tool", screen:true, text:"Game screen captured", tools:[]},
    {role:"assistant", text:"向左走", tools:[]},
  ];
  state.total = state.messages.length;
  const plugin = (await import("../dist/index.js")).default();
  let view;
  await act(async () => { view = renderer.create(plugin.content); });
  t.after(async () => {
    await act(async () => view.unmount());
    plugin.onDismount();
    Object.assign(state, before);
  });
  const button = label => view.root.findAllByType("button").find(b => b.children.includes(label));
  const click = label => act(async () => button(label).props.onClick());
  assert.equal(view.root.findByProps({className:"screenNote"}).children.join(""),"Game screen captured");
  assert.equal(view.root.findAllByProps({className:"msg assistant"}).length,1);
  assert.doesNotMatch(JSON.stringify(view.toJSON()), /read_game_screen|View tool output|X Capture/);
  await click("More");
  await click("Settings");
  assert.match(button("Auto").props.className, /active/);
  await click("Off");
  assert.equal(state.autoScreen,true);
  await click("Save");
  assert.equal(commands.at(-1).autoScreen,false);
  assert.equal(state.autoScreen,false);
});

test("each send samples the current Steam app even before the panel refreshes", async t => {
  const before = structuredClone(state);
  const original = window.SteamUIStore.MainRunningApp;
  state.mode = "chat";
  state.messages = [{role:"user", text:"下一步呢", tools:[], screenNote:"Game screen captured"}];
  state.total = 1;
  const plugin = (await import("../dist/index.js")).default();
  let view;
  await act(async () => { view = renderer.create(plugin.content); });
  t.after(async () => {
    await act(async () => view.unmount());
    plugin.onDismount();
    Object.assign(state, before);
    window.SteamUIStore.MainRunningApp = original;
  });
  const first = commands.length;
  assert.equal(view.root.findByProps({className:"screenNote"}).children.join(""), "Game screen captured");
  for (const app of [original, {appid: 123, display_name:"Second game"}, undefined]) {
    await act(async () => view.root.findByType("entry").props.onChange({target:{value:"现在呢"}}));
    window.SteamUIStore.MainRunningApp = app;
    await act(async () => view.root.findByProps({className:"twoP"}).props.onButtonDown({
      detail:{button:14}, preventDefault() {}, stopPropagation() {},
    }));
  }
  const sent = commands.slice(first).filter(c => c.op === "send");
  assert.deepEqual(sent.map(c => c.game?.id), ["42", "123", undefined]);
  assert.equal(sent[1].game.name,"Second game");
});

test("expanded chat supports editing, voice, screenshots, sending and returning to the same draft", async t => {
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
  await attachLocalScreenshot(view);
  await press(16);
  assert.equal(view.root.findByType("entry").props.value, "keep me");
  assert.equal(view.root.findAllByType("img").length, 2);
  assert.equal(view.root.findByProps({className:"stage"}).props["data-expanded"], true);
  assert(view.root.findByProps({role:"log"}));
  await press(3);
  assert.equal(commands.at(-1).op, "attach_screenshots");
  assert.doesNotMatch(JSON.stringify(view.toJSON()), /X Retake|X Capture/);
  await press(4);
  assert.equal(commands.at(-1).op, "record");
  await press(4);
  assert.equal(view.root.findByType("entry").props.value, "keep me testing");
  await act(async () => view.root.findByType("entry").props.onChange({target:{value:"keep me"}}));
  await press(2);
  assert.equal(view.root.findByType("entry").props.value, "keep me");
  assert.equal(view.root.findAllByType("img").length, 2);
  await clickButton("Expand");
  await press(16);
  assert.equal(view.root.findByType("entry").props.value, "keep me");
  const thumb = view.root.findByProps({className:"btn albumThumb"});
  await act(async () => thumb.props.onClick());
  assert(view.root.findByProps({className:"attachment zoom"}));
  await press(2);
  assert(view.root.findByProps({className:"attachment"}));
  await press(16);
  await press(13);
  await press(14);
  assert(!commands.some(c => c.op === "send"));
  await clickButton("History");
  assert.equal(commands.at(-1).op, "tree");
  await press(2);
  await press(14);
  assert.equal(commands.at(-1).attachment, "album");
  assert.equal(commands.at(-1).text, "keep me");
  assert.equal(view.root.findByType("entry").props.value, "");
  await press(6);
  assert.equal(state.mode, "dev");
  await press(5);
  assert.equal(state.mode, "chat");
});

test("native full screen owns one panel, keeps drafts and preview, and returns to the expanded sidebar", async t => {
  commands.length = 0;
  state.mode = "chat";
  const plugin = (await import("../dist/index.js")).default();
  let focusCount = 0;
  const button = {
    ownerDocument: {defaultView:{requestAnimationFrame(cb) { cb(); return 1; }, cancelAnimationFrame() {}}},
    isConnected: true,
    focus(options) { assert(options.preventScroll); focusCount++; },
  };
  const stage = {
    ownerDocument: {defaultView:null},
    querySelector(selector) { return selector === ".enlarge" ? button : null; },
  };
  let view;
  await act(async () => {
    view = renderer.create(plugin.content, {createNodeMock: el => el.props.className === "stage" ? stage : null});
  });
  t.after(async () => {
    await act(async () => { view.unmount(); plugin.onDismount(); });
    assert.equal(modal, undefined);
  });
  const root = () => (modal || view).root;
  const click = name => act(async () => {
    const b = root().findAllByType("button").find(b => b.children.includes(name));
    assert(b, name);
    assert(!b.props.disabled, name);
    await b.props.onClick();
  });
  const press = button => act(async () => root().findByProps({className:modal ? "twoP full" : "twoP"}).props.onButtonDown({
    detail:{button}, preventDefault() {}, stopPropagation() {},
  }));
  const type = value => act(async () => root().findByType("entry").props.onChange({target:{value}}));
  // Focusable types this prop as a string, but Steam rejects "horizontal" and "vertical".
  const expectFlow = (className, layout) => {
    const nodes = root().findAllByType("focusable").filter(n => n.props.className === className);
    assert(nodes.length > 0, className);
    for (const n of nodes) assert.equal(n.props["flow-children"], layout, className);
  };
  expectFlow("twoP", "column");
  expectFlow("workspace", "column");
  expectFlow("row", "row");
  await type("sidebar");
  await attachLocalScreenshot(view);
  await click("Expand");
  await click("Full screen");
  assert.equal(focusCount, 0);
  assert.equal(view.toJSON(), null);
  assert.equal(root().findByType("modal").props.modalClassName, "twoPWindow");
  expectFlow("twoP full", "row");
  expectFlow("rail", "column");
  expectFlow("workspace", "column");
  expectFlow("row", "row");
  assert(root().findByProps({role:"log"}));
  assert.equal(root().findByType("entry").props.value, "sidebar");
  await press(3);
  assert(!commands.some(c => c.op === "capture"));
  assert.doesNotMatch(JSON.stringify(modal.toJSON()), /X Retake|X Capture/);
  await act(async () => root().findByProps({className:"btn albumThumb"}).props.onClick());
  assert(root().findByProps({className:"attachment zoom"}));
  await press(2);
  assert(modal);
  assert(root().findByProps({className:"attachment"}));
  await type("wide");
  await press(4);
  await press(2);
  assert(modal);
  assert.equal(commands.at(-1).op, "discard");
  await click("History");
  assert.equal(commands.at(-1).op,"tree");
  await press(2);
  assert(modal);
  await press(2);
  assert.equal(modal, undefined);
  assert.equal(focusCount, 1);
  assert.equal(root().findByProps({className:"stage"}).props["data-expanded"], true);
  assert.equal(root().findByType("entry").props.value, "wide");
  assert.equal(commands.filter(c => c.op === "send").length, 0);
  await click("Full screen");
  assert.equal(root().findByProps({className:"twoP full"}).props.actionDescriptionMap[14],"Send");
  await press(14);
  assert.deepEqual(commands.filter(c => c.op === "send").map(c => [c.text,c.attachment]), [["wide","album"]]);
  await click("Code R1");
  assert.equal(state.mode, "dev");
  await press(5);
  assert.equal(state.mode, "chat");
  await click("B Back to sidebar");
  assert(!modal);
  assert.equal(focusCount, 2);
  assert.equal(root().findByType("entry").props.value, "");
  assert.equal(root().findAllByProps({className:"attachment"}).length,0);
  await click("Full screen"); // unloading the plugin must dismiss it as well
});

test("Steam gallery works without a game and preserves cross-page selection, preview and draft", async t => {
  const before = structuredClone(state);
  const game = window.SteamUIStore.MainRunningApp;
  delete window.SteamUIStore.MainRunningApp;
  state.mode = "chat";
  commands.length = 0;
  const plugin = (await import("../dist/index.js")).default();
  let view;
  await act(async () => { view = renderer.create(plugin.content); });
  t.after(async () => {
    await act(async () => { view.unmount(); plugin.onDismount(); });
    window.SteamUIStore.MainRunningApp = game;
    Object.assign(state, before);
  });
  const root = () => (modal || view).root;
  const cards = () => root().findAllByType("button").filter(b=>b.props.className.includes("albumCard"));
  const button = label => root().findAllByType("button").find(b=>b.children.includes(label));
  const click = target => act(async () => {
    const b = typeof target === "string" ? button(target) : target;
    assert(b && !b.props.disabled, String(target));
    await b.props.onClick();
  });
  const press = button => act(async () => root().findByProps({className:modal ? "twoP full" : "twoP"}).props.onButtonDown({
    detail: {button}, preventDefault() {}, stopPropagation() {},
  }));
  await act(async () => root().findByType("entry").props.onChange({target:{value:"compare"}}));
  assert(!button("X Capture"));
  assert(!commands.some(c=>c.op==="screenshots"));
  await click("More");
  await click("Screenshots");
  assert.equal(cards().length,4);
  assert.equal(root().findByProps({className:"albumTiles"}).props["flow-children"],"grid");
  assert(!button("This game"));
  await click(cards()[1]);
  await press(8);
  assert.equal(cards().length,3);
  await click(cards()[0]);
  await press(7);
  assert(cards()[1].props.className.includes("checked"));
  await press(14);
  assert(!commands.some(c=>c.op==="send"));
  await click("Attach · 2/4");
  assert.deepEqual(commands.at(-1).ids, ["img1", "img4"]);
  assert.equal(root().findByType("entry").props.value,"compare");
  assert(!commands.some(c=>c.op==="send"));
  await click("Full screen");
  await click(root().findAllByProps({className:"btn albumThumb"})[1]);
  const preview = () => root().findByProps({className:"transcript"}).findByProps({className:"albumZoom"});
  assert.match(preview().findByType("small").children.join(""), /2\/2/);
  await press(7);
  assert.match(preview().findByType("small").children.join(""), /1\/2/);
  await press(8);
  assert.match(preview().findByType("small").children.join(""), /2\/2/);
  await press(2);
  await click("Edit");
  assert.equal(cards().length,6);
  assert(cards()[4].props.className.includes("checked"));
  await click(cards()[0]);
  await click(cards()[2]);
  assert(cards()[3].props.disabled);
  await press(2);
  assert.equal(root().findAllByProps({className:"btn albumThumb"}).length,2);
  await click("Screenshots");
  await click("Clear");
  await click(cards()[0]);
  await click("Attach · 1/4");
  assert.equal(root().findAllByProps({className:"btn albumThumb"}).length,1);
  await press(2);
  await press(14);
  assert.equal(commands.at(-1).op,"send");
  assert.equal(commands.at(-1).text,"compare");
  assert.equal(commands.at(-1).attachment,"album");
  assert.equal(commands.at(-1).game,undefined);
  assert(!commands.some(c=>c.op==="capture"||c.op==="recent"));
  assert.equal(root().findAllByProps({className:"attachment"}).length,0);
});

test("current-game filter does not discard selected screenshots from other games", async t => {
  const plugin = (await import("../dist/index.js")).default();
  let view;
  await act(async () => { view = renderer.create(plugin.content); });
  t.after(async () => { await act(async () => { view.unmount(); plugin.onDismount(); }); });
  const click = label => act(async () => {
    const b = view.root.findAllByType("button").find(btn => btn.children.includes(label));
    assert(b && !b.props.disabled, label);
    await b.props.onClick();
  });
  const cards = () => view.root.findAllByType("button").filter(b=>b.props.className.includes("albumCard"));
  await click("More");
  await click("Screenshots");
  await act(async () => cards()[1].props.onClick());
  await click("This game");
  assert.equal(commands.at(-1).filter,"42");
  assert(cards().every(b=>!b.props.className.includes("checked")));
  await act(async () => cards()[0].props.onClick());
  await click("All games");
  assert(cards()[1].props.className.includes("checked"));
  await click("Attach · 2/4");
  assert.deepEqual(commands.at(-1).ids,["img1","img0"]);
  await click("Clear");
  assert.equal(commands.at(-1).op,"remove");
});

test("Markdown renders safely in messages and streamed replies across both Steam windows", async t => {
  const before = structuredClone(state);
  const content = [
    "## 攻略", "先 **保存**，再按 *跳跃*。\n~~旧版~~ 与 `one_two` &amp; 补丁", "",
    "3. 过桥", "4. 开门", "   - [x] 钥匙", "", "> 小心", "", "---", "",
    "| 位置 | 数量 |", "| --- | ---: |", "| **宝箱** | 2 |", "",
    "```js", "const x = '<b>**原样**</b>';", "```", "",
    "[攻略](https://example.org) ![图](https://example.org/1.png)", "",
    "<script>bad()</script>", "<img src=x onerror=bad()>",
  ].join("\n");
  state.messages = [{role:"assistant", text:content, tokens:7, tools:[]},
    {role:"user", text:"**继续**", tokens:0, tools:[]}];
  Object.assign(state, {total:2, partial:"### 下一步\n\n**准备**\n\n```sh\necho hello", busy:true});
  const plugin = (await import("../dist/index.js")).default();
  let view;
  await act(async () => { view = renderer.create(plugin.content); });
  t.after(async () => {
    await act(async () => { view.unmount(); plugin.onDismount(); });
    Object.assign(state, before);
  });
  const root = () => (modal || view).root;
  const check = () => {
    const log = root().findByProps({role:"log"});
    const [answer, prompt, live] = log.findAllByProps({className:"md"});
    assert.deepEqual(answer.findByType("h2").children, ["攻略"]);
    assert.deepEqual(answer.findAllByType("strong").map(s=>s.children[0]), ["保存","宝箱"]);
    for (const tag of ["p","br","em","del","blockquote","hr","ol","ul","li","table","pre","code"])
      assert(answer.findAllByType(tag).length, tag);
    assert.equal(answer.findByType("ol").props.start, 3);
    assert.equal(answer.findAllByType("td")[1].props.style.textAlign, "right");
    assert.equal(answer.findByType("pre").findByType("code").children[0], "const x = '<b>**原样**</b>';");
    assert.equal(answer.findByProps({className:"mdLink"}).findByType("small").children.join(""), " (https://example.org)");
    assert(answer.findAllByProps({className:"mdRaw"}).some(s => s.children.join("").includes("<script>bad()")));
    for (const tag of ["script","img","a","input"]) assert.equal(log.findAllByType(tag).length,0);
    assert.deepEqual(prompt.findByType("strong").children, ["继续"]);
    assert.deepEqual(live.findByType("h3").children, ["下一步"]);
    assert.deepEqual(live.findByType("strong").children, ["准备"]);
    assert.deepEqual(live.findByType("code").children, ["echo hello"]);
  };
  check();
  await act(async () => root().findAllByType("button").find(b=>b.children.includes("Expand")).props.onClick());
  check();
  await act(async () => root().findAllByType("button").find(b=>b.children.includes("Full screen")).props.onClick());
  check();
});

test("full screen allows reviewing approvals without any implicit decision", async t => {
  const plugin = (await import("../dist/index.js")).default();
  state.busy = true;
  state.pending = {id:"review", name:"write", path:"hello.txt", detail:"+hello"};
  let view;
  commands.length = 0;
  t.after(async () => {
    await act(async () => { view.unmount(); plugin.onDismount(); });
    delete state.pending;
    state.busy = false;
  });
  await act(async () => { view = renderer.create(plugin.content); });
  const click = label => act(async () => {
    const btn = (modal || view).root.findAllByType("button").find(b => b.children.includes(label));
    assert(btn && !btn.props.disabled);
    await btn.props.onClick();
  });
  await click("Full screen");
  assert.equal(modal.root.findByProps({className:"pad feed code"}).children[0], "+hello");
  await click("B Back to sidebar");
  assert(commands.every(c => c.op === "state"));
  await click("Full screen");
  await click("Deny");
  assert.equal(commands.at(-1).op, "decide");
  assert.equal(commands.at(-1).allow, false);
  assert.equal(commands.at(-1).id, "review");
});

test("folder picker navigates without typing, preserves settings on cancel and applies the chosen folder", async t => {
  const before = structuredClone(state);
  state.mode = "dev";
  state.workspace = "";
  commands.length = 0;
  const plugin = (await import("../dist/index.js")).default();
  let view;
  await act(async () => { view = renderer.create(plugin.content); });
  t.after(async () => {
    await act(async () => { view.unmount(); plugin.onDismount(); });
    Object.assign(state, before);
  });
  const root = () => (modal || view).root;
  const button = label => root().findAllByType("button").find(b => b.children.includes(label)
    || b.findAllByType("span").some(s => s.children.includes(label)));
  const click = label => act(async () => {
    const b = button(label);
    assert(b && !b.props.disabled, label);
    await b.props.onClick();
  });
  const press = button => act(async () => root().findByProps({className:modal ? "twoP full" : "twoP"}).props.onButtonDown({
    detail:{button}, preventDefault() {}, stopPropagation() {},
  }));
  await click("Choose project folder");
  assert.equal(root().findAllByType("entry").length, 0);
  assert(button("Use this folder").props.disabled);
  await press(8);
  assert(button("其他"));
  await press(7);
  await click("Projects");
  await click("项目 A");
  await press(2);
  assert(button("项目 A"));
  await click("Cancel");
  assert(!commands.some(c => c.op === "settings" || c.op === "send"));
  await click("Full screen");
  await click("Choose project folder");
  await click("Projects");
  await click("项目 A");
  await click("Use this folder");
  assert.equal(state.workspace, "Projects/项目 A");
  await click("Switch project");
  assert.equal(commands.at(-1).path, "Projects/项目 A");
  await click("Home");
  await press(2);
  assert(modal);
  await click("B Back to sidebar");
  await click("More");
  await click("Settings");
  assert(!root().findAllByType("button").some(b => b.children.join("").includes("self-test")));
  await click("Change folder");
  await click("Up");
  await click("Use this folder");
  assert.equal(state.workspace, "Projects/项目 A");
  await click("Save");
  assert.equal(state.workspace, "Projects");
  assert(!commands.some(c => ["send","record","capture"].includes(c.op)));
});

test("Quick Access uses its own viewport, clipping ancestors and scale in Steam's 1px JS context", async t => {
  const plugin = (await import("../dist/index.js")).default();
  let height, resize, observer, disconnected = false;
  const clip = {clientHeight: 440, getBoundingClientRect: () => ({bottom: 454})};
  const host = {
    innerHeight: 454,
    getComputedStyle: () => ({overflowY: "auto"}),
    ResizeObserver: class {
      constructor(cb) { observer = cb; }
      observe(el) { assert.equal(el, clip); }
      disconnect() { disconnected = true; }
    },
    addEventListener(type, cb) { if (type === "resize") resize = cb; },
    removeEventListener(type, cb) { if (type === "resize" && resize === cb) resize = undefined; },
  };
  const stage = {
    ownerDocument: {defaultView: host}, parentElement: clip, offsetWidth: 300,
    getBoundingClientRect: () => ({top: 64, width: 300}),
    style: {setProperty(key, value) { if (key === "--space") height = value; }},
  };
  let view;
  window.innerHeight = 1;
  t.after(async () => {
    if (view) await act(async () => view.unmount());
    delete window.innerHeight;
    plugin.onDismount();
  });
  await act(async () => {
    view = renderer.create(plugin.content, {createNodeMock: el => el.props.className === "stage" ? stage : null});
  });
  assert.equal(height, "390px");
  host.innerHeight = 400;
  resize();
  assert.equal(height, "336px");
  host.innerHeight = 600;
  stage.getBoundingClientRect = () => ({top: 64, width: 375});
  observer();
  assert.equal(height, "312px");
  await act(async () => view.unmount());
  view = null;
  assert.equal(resize, undefined);
  assert(disconnected);
});

test("sidebar reuses only the inner panel padding without increasing the host scroll range", async t => {
  const plugin = (await import("../dist/index.js")).default();
  let view, measure, height, padding, scale = 1;
  const clip = {
    clientHeight:440, scrollTop:0, css:{overflowY:"auto"},
    getBoundingClientRect: () => ({bottom:454 * scale}),
  };
  const wrapper = {parentElement:clip, css:{overflowY:"visible", paddingBottom:"20px"}};
  const host = {
    get innerHeight() { return 454 * scale; },
    getComputedStyle: el => el.css,
    ResizeObserver: class {
      constructor(cb) { measure = cb; }
      observe() {}
      disconnect() {}
    },
    addEventListener() {}, removeEventListener() {},
  };
  const stage = {
    ownerDocument:{defaultView:host}, parentElement:wrapper, offsetWidth:300,
    getBoundingClientRect: () => ({top:(64 - clip.scrollTop) * scale, width:300 * scale}),
    style:{setProperty(name, value) {
      if (name === "--space") height = value;
      if (name === "--panel-padding") padding = value;
    }},
  };
  t.after(async () => {
    if (view) await act(async () => view.unmount());
    plugin.onDismount();
  });
  await act(async () => {
    view = renderer.create(plugin.content, {createNodeMock: el => el.props.className === "stage" ? stage : null});
  });
  assert.equal(view.root.findByProps({className:"stage"}).props["data-chat"],true);
  assert.equal(height,"370px");
  assert.equal(padding,"20px");
  clip.scrollTop = 20;
  measure();
  assert.equal(height,"370px");
  assert.equal(padding,"20px");
  assert.equal(clip.scrollTop,20, "do not move the Steam scroll container");
  scale = 1.25;
  measure();
  assert.equal(height,"370px");
  assert.equal(padding,"20px");
  wrapper.css.paddingBottom = "12px";
  wrapper.css.marginBottom = "3px";
  clip.css.borderBottomWidth = "1px";
  measure();
  assert.equal(height,"374px");
  assert.equal(padding,"12px");
  clip.scrollTop = 0;
  measure();
  assert.equal(height,"374px");
  // An equal inset on the scrollport itself belongs to Steam. The flow
  // height hasn't changed, but the plugin can no longer use the extra space.
  wrapper.css.paddingBottom = "0px";
  clip.css.paddingBottom = "12px";
  measure();
  assert.equal(height,"374px");
  assert.equal(padding,"0px");
});

test("the action row stays at the bottom of the composer during a reply", async t => {
  const before = structuredClone(state);
  Object.assign(state, {busy:true, queued:2});
  const plugin = (await import("../dist/index.js")).default();
  let view;
  t.after(async () => {
    if (view) await act(async () => view.unmount());
    plugin.onDismount();
    Object.assign(state,before);
  });
  await act(async () => { view = renderer.create(plugin.content); });
  const composer = view.root.findByProps({className:"composer"});
  assert.match(composer.findByType("small").children.join(""), /Queued 2/);
  assert.deepEqual(composer.children.at(-1).findAllByType("button").map(b=>b.children.join("")),
    ["Steer","Queue","Stop"]);
});

test("long errors remain in the message area next to an independent composer in all chat layouts", async t => {
  const before = structuredClone(state);
  Object.assign(state, {mode:"dev", workspace:"", total:0, messages:[], error:"请检查模型设置。".repeat(30)});
  const plugin = (await import("../dist/index.js")).default();
  let view;
  await act(async () => { view = renderer.create(plugin.content); });
  t.after(async () => {
    await act(async () => { view.unmount(); plugin.onDismount(); });
    Object.assign(state,before);
  });
  const root = () => (modal || view).root;
  const click = label => act(async () => root().findAllByType("button").find(b=>b.children.includes(label)).props.onClick());
  const verify = () => {
    const stage = root().findByProps({className:"stage"});
    const log = stage.findByProps({role:"log"});
    assert.equal(log.findByProps({role:"alert"}).children.join(""),state.error);
    assert.equal(log.findAllByProps({className:"intro"}).length,0);
    assert.equal(log.findAllByType("entry").length,0);
    const composer = stage.findByProps({className:"composer"});
    assert(composer.findByType("entry"));
    assert(composer.findAllByType("button").some(b=>b.children.includes("☰ Send")));
  };
  verify();
  await click("Expand");
  verify();
  await click("Full screen");
  verify();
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
  const jump = view.root.findAllByType("button").find(b => b.children.includes("Jump to latest ↓"));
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
  const button = name => (modal || view).root.findAllByType("button").find(x => x.children.includes(name));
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
  await click("Set model and project");
  assert(button("Save").props.disabled);
  assert(!view.root.findAllByType("entry").some(e=>e.props.bIsPassword));
  await click("Switch to OpenAI API key");
  assert(view.root.findAllByType("entry").some(e=>e.props.bIsPassword));
  await click("Use ChatGPT plan");
  await click("Continue with ChatGPT");
  assert.deepEqual(opened[0], ["http://127.0.0.1:1455/start/demo_1",0,true]);
  await click("Cancel sign-in");
  await click("Continue with ChatGPT");
  await act(async () => view.unmount());
  state.chatgpt = {action:"", focus:"acct", link:"", welcome:true, accounts:[
    {id:"acct", label:"1", allowed:true, signed:true, models:[{id:"a",name:"First"},{id:"b",name:"Second"}]},
  ]};
  await mount();
  await click("Got it");
  const next = view.root.findAllByType("button").filter(b=>b.children.includes("›")).at(-1);
  await act(async () => next.props.onClick());
  await click("Save");
  const command = commands.at(-1);
  assert.equal(command.account,"acct");
  assert.equal(command.model,"b");
  assert.equal(command.provider,"ChatGPT");
  assert(!("key" in command));
  assert(!button("Set model and project"));
  const noUsage = () => assert(!(modal || view).root.findAllByType("button")
    .some(b => b.children.join("").includes("usage")));
  noUsage();
  state.error = "ChatGPT 429";
  await click("Full screen");
  noUsage();
  await click("More");
  assert(button("Manage usage ↗"));
  await click("Back");
  await click("B Back to sidebar");
  noUsage();
  await click("More");
  await click("Manage usage ↗");
  assert.equal(opened.at(-1)[0],"https://chatgpt.com/settings/usage");
  await click("Settings");
  await click("Sign out");
  assert.notEqual(commands.at(-1).op,"chatgpt_logout");
  await click("Confirm sign-out");
  assert.equal(commands.at(-1).op,"chatgpt_logout");
});

test("interface follows Steam, can be changed before sign-in, and preserves both the form and the chat", async t => {
  const before = structuredClone(state);
  window.SteamClient = { Settings: { GetCurrentLanguage: async () => "schinese" } };
  window.navigator = { language: "en-US" };
  state.uiLanguage = "auto";
  state.mode = "chat";
  state.provider = "OpenAI";
  state.profiles = {ChatGPT:{model:"", hasKey:false, base:""}, OpenAI:{model:"mock", hasKey:false, base:""}};
  state.chatgpt = {action:"",link:"",notice:"",welcome:false,focus:null,accounts:[]};
  state.messages = [
    {role:"user", text:"Game screen captured", tools:[]},
    {role:"tool", text:"Game screen captured", screen:true, tools:[]},
    {role:"assistant", text:"Try Settings", tools:[]},
  ];
  state.total = state.messages.length;
  const plugin = (await import("../dist/index.js")).default();
  let view;
  const root = () => (modal || view).root;
  const button = label => root().findAllByType("button").find(b => b.children.includes(label));
  const click = label => act(async () => {
    assert(button(label), label);
    assert(!button(label).props.disabled, label);
    await button(label).props.onClick();
  });
  const type = (entry, value) => act(async () => entry.props.onChange({target:{value}}));
  t.after(async () => {
    await act(async () => { plugin.onDismount(); view?.unmount(); });
    delete window.SteamClient;
    delete window.navigator;
    delete state.chatgpt;
    delete state.uiLanguage;
    Object.assign(state, before);
  });
  commands.length = 0;
  await act(async () => { view = renderer.create(plugin.content); });
  assert(button("更多"));
  assert.equal(root().findByProps({className:"screenNote"}).children[0],"已读取当前游戏画面");
  assert.match(JSON.stringify(view.toJSON()),/Game screen captured/);
  assert.match(JSON.stringify(view.toJSON()),/Try Settings/);
  await type(root().findByType("entry"), "草稿");
  assert.equal(root().findByProps({className:"twoP"}).props.actionDescriptionMap[14], "发送");
  await click("更多");
  await click("设置");
  assert(button("保存").props.disabled);
  await click("English");
  assert(button("Save").props.disabled);
  assert.equal(state.uiLanguage, "en");
  await click("Switch to OpenAI API key");
  await type(root().findAllByType("entry")[0], "pending-model");
  await click("简体中文");
  assert.equal(root().findAllByType("entry")[0].props.value, "pending-model");
  assert.equal(state.uiLanguage, "zh");
  await click("返回");
  await click("展开");
  await click("全屏");
  assert(button("B 返回侧栏"));
  assert(button("本地截图"));
  assert.equal(root().findByType("entry").props.value,"草稿");
  await click("设置");
  await click("English");
  await click("Back to sidebar");
  assert(button("Collapse"));
  assert.equal(root().findByType("entry").props.value,"草稿");
  await click("More");
  await click("Settings");
  await click("System");
  assert(button("跟随系统"));
  assert.deepEqual(commands.filter(c => c.op !== "state").map(c => [c.op,c.language]),
    ["en","zh","en","auto"].map(value => ["ui_language",value]));
});

test("background notices obey the saved override and Steam's Chinese aliases", async t => {
  const plugin = (await import("../dist/index.js")).default();
  const phase = events.get("phase");
  let locale = "english";
  window.SteamClient = { Settings: { GetCurrentLanguage: async () => locale } };
  t.after(() => { plugin.onDismount(); delete window.SteamClient; notifications.length = 0; });
  await phase("done", "auto");
  await phase("waiting", "zh");
  for (locale of ["schinese", "tchinese", "zh_CN", "zh-Hans", "zh-TW"]) await phase("done", "auto");
  await phase("error", "en");
  assert.deepEqual(notifications, ["Done", "等待确认", ...Array(5).fill("已完成"), "Error"]);
});

test("system language handles Steam errors, locale changes and stale lookups", async t => {
  let result, change;
  window.SteamClient = { Settings:{GetCurrentLanguage:() => new Promise(resolve => { result = resolve; })} };
  window.navigator = {language:"zh-Hans-CN"};
  window.addEventListener = (key, callback) => { if (key === "languagechange") change = callback; };
  window.removeEventListener = (key, callback) => { if (callback === change) change = undefined; };
  const plugin = (await import("../dist/index.js")).default();
  let view;
  const language = () => view.root.findByProps({className:"twoP"}).props.lang;
  t.after(() => {
    plugin.onDismount();
    for (const key of ["SteamClient","navigator","addEventListener","removeEventListener"]) delete window[key];
  });
  await act(async () => { view = renderer.create(plugin.content); });
  assert.equal(language(), "zh-CN");
  window.SteamClient.Settings.GetCurrentLanguage = async () => "german";
  await act(async () => change());
  assert.equal(language(), "en-US");
  await act(async () => result("schinese"));
  assert.equal(language(), "en-US");
  window.SteamClient.Settings.GetCurrentLanguage = async () => { throw new Error("Steam unavailable"); };
  await act(async () => change());
  assert.equal(language(), "zh-CN");
  delete window.SteamClient;
  window.navigator.language = "ja-JP";
  await act(async () => change());
  assert.equal(language(), "en-US");
  await act(async () => view.unmount());
  assert.equal(change, undefined);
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
  await attachLocalScreenshot(view);
  await press(4);
  assert(!commands.some(c=>c.op==="record"));
  await click("Download and enable");
  assert.equal(commands.at(-1).model,"base");
  assert.equal(view.root.findByProps({role:"progressbar"}).props["aria-valuenow"],0);
  await click("Cancel download");
  assert.equal(commands.at(-1).op,"voice_cancel");
  await click("Auto");
  assert.equal(commands.at(-1).language,"auto");
  await click("Prefer Vulkan");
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
  await click("More");
  await click("Voice settings");
  await click("Delete model");
  assert.notEqual(commands.at(-1).op,"voice_delete");
  await click("Confirm delete");
  assert.equal(commands.at(-1).op,"voice_delete");
  await press(2);
  await click("Settings");
  const input = () => view.root.findAllByType("entry").find(c=>c.props.bIsPassword);
  await act(async()=>input().props.onChange({target:{value:"temporary"}}));
  await click("Voice settings");
  await press(2);
  assert.equal(input().props.value,"temporary");
  assert(!commands.some(c=>c.op==="send"));
});
