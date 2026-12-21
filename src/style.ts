export const style = `
.twoP{--paper:#eef4fb;--sub:#adbfce;--ember:#ff935f;--ink:#101a24;--blue:#8bdcff;
 color:var(--paper);font-size:14px;line-height:1.38;overflow-wrap:anywhere}
.twoP *{box-sizing:border-box}
.twoP .stage,.twoP .page{padding:0 10px 10px}
.twoP .stage{height:var(--space,100vh);display:flex;flex-direction:column;overflow-y:auto;scrollbar-width:thin}
.twoP .stage>*{flex-shrink:0}
.twoP .row{display:flex;align-items:center;gap:6px;margin:7px 0}
.twoP .top{display:flex;align-items:center;gap:8px;padding:0 0 7px;min-height:48px}
.twoP .top img{height:38px;width:38px;image-rendering:pixelated;object-fit:contain}
.twoP .identity{flex:auto;min-width:0}
.twoP .identity>div,.twoP .project{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.twoP .top b{font:bold 14px/1.5 monospace;letter-spacing:.6px}
.twoP .top em{margin-left:6px;font:normal 12px/1.4 sans-serif;color:var(--ember)}
.twoP .topActions{flex:none}
.twoP .topActions .row{margin:0}
.twoP .sub,.twoP small{font-size:12px;color:var(--sub);line-height:1.5}
.twoP .tag{color:var(--blue);font-size:12px;line-height:18px}
.twoP .pad{background:var(--ink);padding:10px;border-radius:6px;margin:7px 0}
.twoP .stage .transcript,.twoP .stage>.feed{flex:1 1 0;min-height:84px}
.twoP .transcript{position:relative;background:var(--ink);border-radius:6px;overflow:hidden}
.twoP .feed{overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#506b80 transparent}
.twoP .transcript .feed{position:absolute;inset:0;touch-action:pan-y}
.twoP .messages{padding:13px 12px}
.twoP .jump{position:absolute;right:9px;bottom:9px;box-shadow:0 1px 9px #0008;border-radius:4px}
.twoP .msg{white-space:pre-wrap;margin:0 0 15px;font-size:16px;line-height:1.55;overflow-wrap:anywhere;text-wrap:pretty}
.twoP .msg:last-child{margin-bottom:0}
.twoP .msg strong{font-size:13px;display:block;color:var(--ember);margin:0 0 4px}
.twoP .user{background:#213a50;padding:9px 12px;border-radius:9px 9px 2px 9px;width:fit-content;max-width:95%;margin-left:auto}
.twoP .user strong{color:var(--blue)}
.twoP .code{font:13px/1.5 monospace;white-space:pre-wrap;tab-size:2;overflow-wrap:anywhere}
.twoP .tool{font:13px/1.4 monospace;color:var(--sub);background:#1c2936;padding:6px}
.twoP .btn{padding:7px 5px!important;font-size:14px!important;font-weight:600!important;line-height:20px!important;
 border-radius:5px!important;min-width:0!important;width:100%!important;flex:1 1 0!important;white-space:normal!important;
 background:#304356!important;color:var(--paper)!important;box-shadow:none!important;text-overflow:clip!important;height:auto!important}
.twoP .btn.active{background:var(--ember)!important;color:#1b1715!important}
.twoP .btn.subtle{background:#1a2835!important;color:var(--blue)!important}
.twoP .btn.usage{font-size:12px!important;line-height:17px!important;background:transparent!important;
 color:var(--blue)!important;padding:4px 0 0!important;text-align:left!important}
.twoP .btn.login{background:#f5f7fa!important;color:#10151c!important;min-height:39px!important;border-radius:8px!important}
.twoP .pick{flex:4 1 auto;min-width:0;max-width:68%;text-align:center}
.twoP .btn.quiet{flex:none!important;width:44px!important;padding:6px 0!important;color:#dae7f0!important;font-size:13px!important}
.twoP .modes{margin-bottom:7px}
.twoP .modes .row{margin:0;gap:0}
.twoP .modes .btn{padding:5px 3px!important;background:transparent!important;color:#b6c7d5!important;
 border-radius:2px!important;box-shadow:inset 0 -2px #344a5f!important}
.twoP .modes .btn.active{color:var(--ember)!important;box-shadow:inset 0 -2px var(--ember)!important}
.twoP .modes .btn.active:disabled{opacity:1}
.twoP .project{margin-top:4px}
.twoP .entry{margin:9px 0}
.twoP .composer .row,.twoP .composer .entry{margin:7px 0 0}
.twoP .composer input{min-height:40px!important;font-size:16px!important}
.twoP .btn.thumb{display:flex!important;align-items:center;justify-content:flex-start;gap:8px;font-size:12px!important;
 text-align:left!important;padding:3px 6px 3px 3px!important;background:#253a4e!important;color:var(--blue)!important}
.twoP .preview{width:52px;height:30px;object-fit:contain;background:var(--ink);border-radius:3px}
.twoP .zoom .thumb{display:block!important;text-align:center!important}
.twoP .zoom .preview{width:100%;height:auto;max-height:21vh;display:block;margin:0 0 2px}
.twoP .btn.remove{flex:0 0 56px!important;font-size:13px!important}
.twoP .btn:focus,.twoP .btn.gpfocus,.twoP .btn:focus-within{background:#f2f7ff!important;color:#061725!important;outline:2px solid var(--blue)!important}
.twoP .btn:disabled,.twoP .btn.Disabled{opacity:.46}
.twoP .warn{color:#ffc49b;font-size:13px;padding:7px 0}
.twoP input{font-size:14px!important}
.twoP .title{font-weight:650;margin:12px 0 6px}
.twoP .intro{padding:13px 0;font-size:15px;line-height:1.6}
.twoP .intro b{color:#ffb28c;font-size:18px}
.twoP .blank{height:5px}
.twoP .voicePage{max-height:var(--space,100vh);overflow-y:auto;scrollbar-width:thin}
.twoP .voiceStatus{color:var(--blue);margin:9px 0}
.twoP .voiceCard.selected{box-shadow:inset 3px 0 var(--ember)}
.twoP .voiceCard .row{margin-bottom:0}
.twoP .voiceHeading{display:flex;align-items:center;justify-content:space-between;font-size:15px}
.twoP .voiceHeading span{font-size:12px;color:var(--ember)}
.twoP .voiceTrack{background:#304356;height:5px;margin-top:8px;border-radius:4px;overflow:hidden}
.twoP .voiceTrack>div{height:100%;background:var(--ember)}
`;
