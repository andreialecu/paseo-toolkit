// Build a standalone fixture from the same web bridge used in Paseo.
import { build } from "esbuild";
import { writeFile } from "node:fs/promises";
export async function bundle() {
  const result = await build({
    entryPoints: ["client/web.ts"],
    write: false,
    bundle: true,
    format: "iife",
    globalName: "bridge",
    plugins: [
      {
        name: "web",
        setup(b) {
          b.onResolve({ filter: /^react-native$/ }, () => ({
            path: "rn",
            namespace: "mock",
          }));
          b.onLoad({ filter: /.*/, namespace: "mock" }, () => ({
            contents: 'export const Platform={OS:"web"}',
          }));
        },
      },
    ],
  });
  return result.outputFiles[0].text;
}
export function html(script) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Next Prompt · local preview</title>
<style>
:root{color-scheme:light dark;--bg:light-dark(#f5f6f7,#151617);--ink:light-dark(#232627,#f1f3f5);--muted:light-dark(#646b73,#adb4bd);--surface:light-dark(white,#202224);--line:light-dark(#dadde1,#383b3e);--accent:light-dark(#126b53,#79d8bb)}
*{box-sizing:border-box}body{font:16px/1.55 system-ui;margin:0;color:var(--ink);background:var(--bg)}main{max-width:780px;padding:8vh 24px;margin:auto}header,footer{display:flex;align-items:center;gap:14px;flex-wrap:wrap}header{justify-content:space-between;border-bottom:1px solid var(--line);padding-bottom:18px}h1{font-size:21px;margin:0}button,kbd{font:inherit;border:1px solid var(--line);background:var(--surface);color:inherit;border-radius:8px;padding:5px 10px}button{cursor:pointer}button[aria-pressed=true]{color:var(--accent);border-color:currentColor}p{margin:22px 0}.prompt{margin:30px 0 30px auto;width:fit-content;background:var(--surface);padding:10px 16px;border-radius:16px}small,footer,textarea::placeholder{color:var(--muted)}pre{overflow:auto;background:var(--surface);padding:18px;border-radius:12px}textarea{width:100%;margin:16px 0;resize:vertical;border-radius:18px;padding:18px;background:var(--surface);font:inherit;color:inherit;border:1px solid var(--line);outline-color:var(--accent)}footer{font-size:14px}footer button{margin-left:auto}kbd{padding:1px 5px}small{font-size:13px}</style>
<main><header><h1>Next Prompt</h1><nav><button id="claude">Claude</button> <button id="codex">Codex</button></nav></header>
<p class="prompt"></p><strong id="who"></strong><pre></pre>
<section><span data-testid="next-prompt-anchor-lab"></span><textarea rows="3" data-composer-input aria-label="Draft" placeholder="Write a message…"></textarea></section>
<footer><span><kbd>Tab</kbd> Insert</span><span><kbd>Esc</kbd> Dismiss</span><button id="again">Replay turn</button></footer>
<p><small>Local preview · Synthetic examples · Nothing is sent</small></p></main>
<script>${script}</script>
<script>
const box=document.querySelector('textarea'),draft={claude:"",codex:""}
let active,dispose
function replay(){
 dispose?.()
 box.focus()
 if(box.value)return
 const text=active==="claude"?"Now add fahrenheitToCelsius in one line":"Now write both functions."
 dispose=bridge.attach("next-prompt-anchor-lab",text,()=>{
 if(box.value)return false
 box.setRangeText(text,0,0,"end")
 return true
 },()=>{},()=>{})
}
function pick(name){
 if(active)draft[active]=box.value
 active=name
 const claude=name==="claude"
 document.querySelector(".prompt").textContent=claude?"Show the function in one line.":"Suggest two names for temperature conversion functions."
 document.querySelector("strong").textContent=claude?"Claude":"Codex"
 document.querySelector("pre").textContent=claude?"const celsiusToFahrenheit = c => c * 9 / 5 + 32;":"celsiusToFahrenheit  ·  fahrenheitToCelsius"
 for(const b of document.querySelectorAll("nav button"))b.setAttribute("aria-pressed",b.id===name)
 box.value=draft[name]
 replay()
}
for(const b of document.querySelectorAll("nav button"))b.onclick=()=>pick(b.id)
document.querySelector("#again").onclick=replay
pick("claude")
</script></html>`;
}
if (process.argv[1]?.endsWith("/preview.mjs"))
  await writeFile(process.argv[2] ?? "preview.html", html(await bundle()));
