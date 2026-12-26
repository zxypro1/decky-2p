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
.twoP .topActions .row{margin:0;gap:4px}
.twoP [data-expanded] .top img,.twoP [data-expanded] .top .tag{display:none}
.twoP .sub,.twoP small{font-size:12px;color:var(--sub);line-height:1.5}
.twoP .tag{color:var(--blue);font-size:12px;line-height:18px}
.twoP .pad{background:var(--ink);padding:10px;border-radius:6px;margin:7px 0}
.twoP .stage>.feed{flex:1 1 0;min-height:84px}
.twoP .transcript{position:relative;flex:1 1 0;min-height:0;background:var(--ink);border-radius:6px;
 overflow:hidden;container:twop-messages / size}
.twoP .feed{overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#506b80 transparent}
.twoP .transcript .feed{position:absolute;inset:0;touch-action:pan-y}
.twoP .messages{padding:13px 12px}
.twoP .jump{position:absolute;right:9px;bottom:9px;box-shadow:0 1px 9px #0008;border-radius:4px}
.twoP .msg{white-space:pre-wrap;margin:0 0 15px;font-size:16px;line-height:1.55;overflow-wrap:anywhere;text-wrap:pretty}
.twoP .msg:last-child{margin-bottom:0}
.twoP .msg>strong{font-size:13px;display:block;color:var(--ember);margin:0 0 4px}
.twoP .user{background:#213a50;padding:9px 12px;border-radius:9px 9px 2px 9px;width:fit-content;max-width:95%;margin-left:auto}
.twoP .user>strong{color:var(--blue)}
.twoP .streaming>strong::after{content:" ▌";color:var(--blue)}
.twoP .md{white-space:normal;min-width:0;text-wrap:wrap;overflow-wrap:anywhere}
.twoP .mdRaw{white-space:pre-wrap}
.twoP .md :is(p,blockquote,pre,ol,ul,table,hr){margin:.5em 0}
.twoP .md :is(h1,h2,h3,h4,h5,h6){font-weight:700;font-size:1.04em;line-height:1.35;margin:.9em 0 .35em;color:inherit}
.twoP .md h1{font-size:1.3em}
.twoP .md h2{font-size:1.18em}
.twoP .md h3{font-size:1.1em}
.twoP .md :is(p,li){font:inherit;color:inherit}
.twoP .md strong{display:inline;font-weight:700;color:#fff}
.twoP .md em{font-style:italic}
.twoP .md del{text-decoration:line-through}
.twoP .md .mdLink{color:var(--blue)}
.twoP .md :is(ul,ol){padding-left:1.5em;list-style:disc outside}
.twoP .md ol{list-style-type:decimal}
.twoP .md li{display:list-item;margin:.2em 0}
.twoP .md li::marker{color:var(--blue)}
.twoP .md li.task{list-style:none;margin-left:-1.2em}
.twoP .md blockquote{border-left:3px solid var(--blue);padding-left:.7em;color:#c5d5e4}
.twoP .md hr{border:0;border-top:1px solid #496179}
.twoP .md code{font: .88em/1.5 monospace;color:#abe4ff;background:#09141ec9;padding:.1em .3em;border-radius:4px}
.twoP .md pre{padding:8px 10px;background:#09141e;border-radius:6px;white-space:pre-wrap;tab-size:2}
.twoP .md pre small{display:block;color:var(--blue);margin-bottom:4px}
.twoP .md pre code{display:block;background:none;padding:0;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--paper)}
.twoP .md table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:.9em}
.twoP .md :is(th,td){padding:.3em .4em;border:1px solid #425a72;vertical-align:top;overflow-wrap:anywhere}
.twoP .md th{background:#263e54;font-weight:bold}
.twoP .md :first-child{margin-top:0}
.twoP .md :last-child{margin-bottom:0}
.twoP .code{font:13px/1.5 monospace;white-space:pre-wrap;tab-size:2;overflow-wrap:anywhere}
.twoP .tool{font:13px/1.4 monospace;color:var(--sub);background:#1c2936;padding:6px}
.twoP .btn{padding:7px 5px!important;font-size:14px!important;font-weight:600!important;line-height:20px!important;
 border-radius:5px!important;min-width:0!important;width:100%!important;flex:1 1 0!important;white-space:normal!important;
 background:#304356!important;color:var(--paper)!important;box-shadow:none!important;text-overflow:clip!important;height:auto!important}
.twoP .btn.active{background:var(--ember)!important;color:#1b1715!important}
.twoP .btn.subtle{background:#1a2835!important;color:var(--blue)!important}
.twoP .btn.login{background:#f5f7fa!important;color:#10151c!important;min-height:39px!important;border-radius:8px!important}
.twoP .pick{flex:4 1 auto;min-width:0;max-width:68%;text-align:center}
.twoP .btn.quiet{flex:none!important;width:auto!important;padding:6px 5px!important;color:#dae7f0!important;
 font-size:12px!important;white-space:nowrap!important}
.twoP .modes{margin-bottom:7px}
.twoP .modes .row{margin:0;gap:0}
.twoP .modes .btn{padding:5px 3px!important;background:transparent!important;color:#b6c7d5!important;
 border-radius:2px!important;box-shadow:inset 0 -2px #344a5f!important}
.twoP .modes .btn.active{color:var(--ember)!important;box-shadow:inset 0 -2px var(--ember)!important}
.twoP .modes .btn.active:disabled{opacity:1}
.twoP .btn.projectSwitch{display:flex!important;align-items:center;gap:8px;font-size:12px!important;
 padding:4px 5px 0!important;background:transparent!important;color:var(--blue)!important}
.twoP .project{text-align:left;flex:1;min-width:0}
.twoP .folderPage{height:var(--space,100vh);overflow-y:auto;scrollbar-width:thin}
.twoP .galleryPage{height:var(--space,100vh);display:flex;flex-direction:column;overflow-y:auto;scrollbar-width:thin}
.twoP .gallery{flex:auto;min-height:250px;display:flex;flex-direction:column;gap:6px}
.twoP .gallery .row{margin:0}
.twoP .albumHeader{display:flex;align-items:center;gap:6px}
.twoP .albumHeader b{flex:auto;text-align:center;font-size:14px}
.twoP .albumHeader .btn,.twoP .albumClear{flex:0 0 auto!important;width:auto!important;padding-inline:10px!important}
.twoP .albumGrid{flex:1 1 0;overflow-y:auto;scrollbar-width:thin;padding:3px;scroll-padding-block:3px}
.twoP .albumTiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.twoP .btn.albumCard{display:block!important;overflow:hidden!important;padding:3px!important;text-align:left!important;
 background:#1d3042!important;line-height:1.2!important;color:var(--paper)!important}
.twoP .albumFrame{display:flex;align-items:center;justify-content:center;position:relative;
 width:100%;height:clamp(54px,calc((var(--space,390px) - 238px)/2),92px);background:#09141e;border-radius:3px}
.twoP .albumFrame img,.twoP .albumThumb img{display:block;object-fit:contain;width:100%;height:100%;border-radius:3px}
.twoP .albumFrame b{position:absolute;right:4px;top:4px;background:var(--ember);border-radius:50%;text-align:center;
 color:#141d23;width:21px;height:21px;font:700 13px/21px sans-serif;box-shadow:0 1px 5px #0008}
.twoP .albumName,.twoP .albumCard small,.twoP .albumZoom small{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.twoP .albumName{margin:4px 3px 1px;font-size:13px}
.twoP .albumCard small{margin-inline:3px;font-weight:400;line-height:16px;color:inherit;opacity:.82}
.twoP .btn.checked{box-shadow:inset 0 0 0 2px var(--ember)!important}
.twoP .albumGrid .albumCard:focus,.twoP .albumGrid .albumCard.gpfocus{color:#09141e!important;outline-offset:0}
.twoP .btn.albumThumb{height:36px!important;padding:2px!important;max-width:62px!important;background:#0d1822!important}
.twoP .btn.albumEdit{flex:0 0 45px!important;padding-inline:2px!important;font-size:13px!important}
.twoP .albumThumb+.albumEdit{margin-left:auto}
.twoP .transcript:has(.albumZoom) .feed{visibility:hidden}
.twoP .albumZoom{position:absolute;inset:0;display:flex;flex-direction:column;gap:2px;text-align:center;background:#09141e}
.twoP .albumZoom .preview{display:block;min-height:0;flex:1 1 0;width:100%;object-fit:contain}
.twoP .albumZoom small{flex-shrink:0;padding:0 5px 2px}
.twoP.full .albumTiles{grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.twoP.full .albumFrame{height:clamp(70px,calc((100vh - 316px)/2),164px)}
.twoP.full .albumName{font-size:14px}
.twoP.full .btn.albumThumb{max-width:86px!important;height:50px!important}
.twoP.full .btn.albumEdit{flex-basis:68px!important}
.twoP .folderBrowser{display:flex;flex-direction:column;gap:6px;height:100%;min-height:245px}
.twoP .folderBrowser>.row{margin:0}
.twoP .folderPath{background:var(--ink);padding:7px 9px;font-size:14px;line-height:19px;
 border-radius:5px;color:var(--blue);white-space:pre-wrap;overflow-wrap:anywhere;unicode-bidi:isolate}
.twoP .folderBrowser .folderPath{max-height:71px;overflow:auto;scrollbar-width:thin}
.twoP .folderList{flex:1 1 0;min-height:44px;overflow-y:auto;overscroll-behavior:contain;
 scrollbar-width:thin;padding:3px;scroll-padding-block:4px}
.twoP .folderList .btn.folderItem{display:flex!important;align-items:center;gap:10px;
 text-align:left!important;background:#203345!important;padding:7px 10px!important;margin-bottom:4px}
.twoP .folderList svg{flex:none;color:var(--blue)}
.twoP .folderItem span:first-of-type{min-width:0;flex:1;white-space:pre-wrap;overflow-wrap:anywhere}
.twoP .folderItem span:last-child{font-size:21px}
.twoP .folderList .btn.folderItem:is(:focus,.gpfocus){background:#edf7ff!important;color:#081a2a!important}
.twoP .folderItem:is(:focus,.gpfocus) svg{color:inherit}
.twoP .folderBrowser .btn.chooseFolder{flex:none!important}
.twoP .entry{margin:9px 0}
.twoP .composer .row,.twoP .composer .entry{margin:7px 0 0}
.twoP .composer input{min-height:40px!important;font-size:16px!important}
.twoP .screenNote{display:block;margin:5px 0;color:var(--sub)}
.twoP .btn:focus,.twoP .btn.gpfocus,.twoP .btn:focus-within{background:#f2f7ff!important;color:#061725!important;outline:2px solid var(--blue)!important}
.twoP .btn:disabled,.twoP .btn.Disabled{opacity:.46}
.twoP .warn{color:#ffc49b;font-size:13px;padding:7px 0}
.twoP input{font-size:14px!important}
.twoP .title{font-weight:650;margin:12px 0 6px}
.twoP .intro{padding:13px 0;font-size:15px;line-height:1.6}
.twoP .intro b{color:#ffb28c;font-size:18px}
.twoP .introHint{margin-top:5px}
.twoP .voicePage{max-height:var(--space,100vh);overflow-y:auto;scrollbar-width:thin}
.twoP .voiceStatus{color:var(--blue);margin:9px 0}
.twoP .voiceCard.selected{box-shadow:inset 3px 0 var(--ember)}
.twoP .voiceCard .row{margin-bottom:0}
.twoP .voiceHeading{display:flex;align-items:center;justify-content:space-between;font-size:15px}
.twoP .voiceHeading span{font-size:12px;color:var(--ember)}
.twoP .voiceTrack{background:#304356;height:5px;margin-top:8px;border-radius:4px;overflow:hidden}
.twoP .voiceTrack>div{height:100%;background:var(--ember)}

/* Steam reserves the header and footer for regular dialogs. Cover them only
   while our own modal is active, without changing the Quick Access window. */
.FullModalOverlay:has(> .ModalOverlayContent.active .twoPWindow){z-index:7100!important}
.twoPWindow{position:absolute!important;inset:0!important;overflow:hidden!important;padding:0!important;
 width:100%!important;height:100%!important;max-height:none!important}
.twoPWindow .DialogContent,.twoPWindow .DialogContent_InnerWidth,.twoPWindow form{
 border:none!important;box-sizing:border-box!important;margin:0!important;padding:0!important;
 max-width:none!important;max-height:none!important;width:100%!important;height:100%!important}
.twoP.full{width:100%;height:100%;display:grid;grid-template-columns:clamp(166px,22vw,240px) minmax(0,1fr);
 grid-template-rows:minmax(0,1fr);background:#101a24;color:var(--paper);text-align:left}
.twoP.full>.pad{grid-column:1/-1;margin:auto;max-width:360px}
.twoP.full .workspace{min-width:0;min-height:0;display:flex;flex-direction:column;
 padding:0 clamp(14px,2.5vw,42px);background:#14212e}
.twoP.full .wideTop{display:flex;align-items:center;gap:12px;min-height:64px;border-bottom:1px solid #2a3c4d;flex:none}
.twoP.full .wideTop b{font-size:19px}
.twoP.full .wideTop em{font-size:12px;font-style:normal;color:var(--ember);margin-left:10px}
.twoP.full .btn.exit{flex:none!important;width:auto!important;padding:7px 13px!important}
.twoP.full .stage,.twoP.full .page{flex:1 1 0;min-height:0;width:100%;max-width:940px;
 margin:0 auto;overflow-y:auto;scrollbar-width:thin;padding:0 4px 14px}
.twoP.full .page{padding:6px 6px 18px;max-width:660px}
.twoP.full .rail{min-width:0;display:flex;flex-direction:column;overflow-y:auto;scrollbar-width:thin;
 background:#0d1620;border-right:1px solid #293949;padding:0 12px 14px;gap:4px}
.twoP.full .brand{display:flex;align-items:center;gap:9px;min-height:68px;padding:0 4px}
.twoP.full .brand img{image-rendering:pixelated;width:38px;height:38px}
.twoP.full .brand b{font:700 14px/1.5 monospace;letter-spacing:.8px}
.twoP.full .modes{margin:2px 0 10px}
.twoP.full .modes .btn{padding:7px 0!important;white-space:nowrap!important}
.twoP.full .btn.navItem{display:flex!important;justify-content:flex-start;align-items:center;gap:11px;
 flex:none!important;text-align:left!important;padding:9px 12px!important;background:transparent!important;color:#c2d4e4!important}
.twoP.full .btn.navItem.selected{background:#233b50!important;color:var(--blue)!important}
.twoP.full .railFoot{margin-top:auto;padding:12px 6px 2px;border-top:1px solid #263847;font-size:13px}
.twoP.full .railFoot>div{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:3px}
.twoP.full .transcript{border-radius:0;background:transparent}
.twoP.full .messages{padding:18px 5px 20px}
.twoP.full .msg{margin-bottom:18px;line-height:1.6}
.twoP.full .msg.user{max-width:84%;background:#23425b}
.twoP.full .code,.twoP.full .tool{background:#0d1822;border-radius:6px;padding:12px;font-size:14px}
.twoP.full .intro{max-width:24em;margin:clamp(12px,7vh,84px) auto 0;text-align:center;color:var(--sub)}
.twoP.full .intro b{font-size:23px}
.twoP.full .introHint{margin-top:10px}
.twoP.full .composer{border-top:1px solid #314558;padding-top:2px}
.twoP.full .composer .row{gap:9px}
.twoP.full .composer>.row:last-child .btn:not(.active){flex:0 1 104px!important}
.twoP.full .composer>.row:last-child .btn.active{flex:0 1 137px!important;margin-left:auto!important}
.twoP.full .btn:focus,.twoP.full .btn.gpfocus,.twoP.full .btn:focus-within{
 background:#edf7ff!important;color:#081a2a!important;outline:2px solid var(--blue)!important}
/* Keep focus changes inside the chat viewport. Only the transcript scrolls
   during conversation. Settings and long approvals keep their own scrolling. */
.twoP .stage[data-chat]{overflow:clip}
/* Use the Panel's empty bottom strip without increasing its scroll height. */
.twoP:not(.full) .stage[data-chat]{container:twop-chat / size;padding-bottom:0;
 height:calc(var(--space,100vh) + var(--panel-padding,0px));margin-bottom:calc(0px - var(--panel-padding,0px))}
.twoP:not(.full) .composer>.row:last-child .btn{outline-offset:-2px!important}
.twoP [data-chat] .top{min-height:40px;padding-bottom:4px}
.twoP [data-chat] .top img{width:32px;height:32px}
.twoP [data-chat] .top b{line-height:1.3}
.twoP [data-chat] .top .tag{line-height:16px}
.twoP [data-expanded] .top{min-height:36px}
.twoP [data-chat] .modes{margin-bottom:5px}
.twoP:not(.full) .composer :is(.row,.entry){margin-top:5px}
@container twop-chat (max-height:330px){
 .twoP [data-chat] .top{min-height:34px;padding-bottom:2px}
 .twoP .top .tag{display:none}
 .twoP .modes .btn{padding-block:3px!important}
 .twoP .composer .btn{padding-block:4px!important}
 .twoP .composer input{min-height:34px!important}
}
@container twop-messages (max-height:140px){
 .twoP .messages:has(.intro){padding:5px 10px}
 .twoP .messages .intro{padding:0;margin:0;font-size:14px;line-height:1.4}
 .twoP .messages .intro b{font-size:16px}
 .twoP .messages .introHint{margin-top:3px}
}
@container twop-messages (max-height:82px){
 .twoP .introHint{display:none}
}
@container twop-messages (max-height:36px){
 .twoP .messages:has(.intro){padding-block:0}
}
@media(max-height:450px){
 .twoP.full .brand,.twoP.full .wideTop{min-height:52px}
 .twoP.full .btn.navItem{padding:6px 10px!important}
 .twoP.full .railFoot{padding-top:6px}
 .twoP.full .stage{padding-bottom:7px}
}
@media(max-width:620px){
 .twoP.full{grid-template-columns:144px minmax(0,1fr)}
 .twoP.full .rail{padding-inline:7px}
 .twoP.full .brand b{font-size:12px}
 .twoP.full .brand img{width:28px;height:28px}
 .twoP.full .workspace{padding:0 9px}
 .twoP.full .btn.exit{padding:6px!important;font-size:12px!important}
}
`;
