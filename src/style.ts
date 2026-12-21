export const style = `
.twoP{--paper:#eef4fb;--sub:#adbfce;--ember:#ff8854;--ink:#101a24;--blue:#8bdcff;
 color:var(--paper);font-size:14px;line-height:1.38;padding:3px 13px 16px;overflow-wrap:anywhere}
.twoP *{box-sizing:border-box}
.twoP .row{display:flex;align-items:center;gap:5px;margin:7px 0}
.twoP .top{display:flex;align-items:center;gap:10px;padding:3px 0 4px}
.twoP .top img{height:49px;width:49px;image-rendering:pixelated;object-fit:contain}
.twoP .top b{font:bold 15px/1.4 monospace;letter-spacing:1px}
.twoP .top em{margin-left:7px;font:normal 12px/1.4 sans-serif;color:var(--ember)}
.twoP .sub,.twoP small{font-size:12px;color:var(--sub);line-height:1.5}
.twoP .tag{color:var(--blue);font-size:12px;padding:4px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.twoP .pad{background:var(--ink);padding:10px;border-radius:6px;margin:7px 0}
.twoP .feed{max-height:272px;min-height:60px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}
.twoP .msg{white-space:pre-wrap;margin:0 0 12px;font-size:14px;line-height:1.48;overflow-wrap:anywhere}
.twoP .msg:last-child{margin-bottom:0}
.twoP .msg strong{font-size:12px;display:block;color:var(--ember);margin-bottom:3px}
.twoP .user{background:#20374a;padding:8px;border-radius:5px;margin-left:11px}
.twoP .user strong{color:var(--blue)}
.twoP .code{font:12px/1.5 monospace;white-space:pre-wrap;tab-size:2;overflow-wrap:anywhere}
.twoP .tool{font:12px/1.4 monospace;color:var(--sub);background:#1c2936;padding:6px}
.twoP .btn{padding:7px 5px!important;font-size:13px!important;font-weight:600!important;line-height:19px!important;
 border-radius:4px!important;min-width:0!important;width:100%!important;flex:1 1 0!important;white-space:normal!important;
 background:#304356!important;color:var(--paper)!important;box-shadow:none!important;text-overflow:clip!important;height:auto!important}
.twoP .btn.active{background:var(--ember)!important;color:#1b1715!important}
.twoP .btn.subtle{background:#1a2835!important;color:var(--blue)!important}
.twoP .btn:focus,.twoP .btn.gpfocus,.twoP .btn:focus-within{background:#f2f7ff!important;color:#061725!important;outline:2px solid var(--blue)!important}
.twoP .btn:disabled,.twoP .btn.Disabled{opacity:.46}
.twoP .warn{color:#ffc49b;font-size:13px;padding:7px 0}
.twoP .preview{width:100%;max-height:118px;object-fit:contain;background:var(--ink)}
.twoP .entry{margin:9px 0}
.twoP input{font-size:14px!important}
.twoP .title{font-weight:650;margin:12px 0 6px}
.twoP .intro{padding:13px 0;font-size:15px}
.twoP .intro b{color:#ffb28c}
.twoP .key{color:var(--blue);font-weight:600}
.twoP .blank{height:5px}
`;
