// The preview renders one self-contained document. Inline styles and scripts run,
// so charts and tables built in the page still work. Network requests, remote
// resources, nested frames and form posts are refused. This matches the policy
// of Paseo's built-in HTML preview.
export const PREVIEW_POLICY = [
  "default-src 'none'",
  "script-src 'unsafe-inline' 'unsafe-eval' blob:",
  "style-src 'unsafe-inline'",
  "img-src data: blob:",
  "font-src data:",
  "media-src data: blob:",
  "connect-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
  "frame-src 'none'",
  "object-src 'none'",
].join("; ");

// The sandboxed frame has an opaque origin, so localStorage and sessionStorage
// throw. Pages that use them get an in-memory stand-in that forgets everything
// when the tab closes.
const STORAGE_SHIM = `<script>(()=>{const make=()=>{const m=new Map();return{get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.has(String(k))?m.get(String(k)):null,setItem:(k,v)=>{m.set(String(k),String(v))},removeItem:k=>{m.delete(String(k))},clear:()=>m.clear()}};for(const name of["localStorage","sessionStorage"]){try{window[name].length}catch{Object.defineProperty(window,name,{value:make(),configurable:true})}}})()</script>`;

// A meta CSP only applies from <head>, before any of the page's own markup.
// Finding the page's doctype safely means reimplementing part of the HTML
// tokenizer, so the prologue supplies its own doctype and policy first. The
// page's doctype then becomes a stray token that the parser ignores.
export const PROLOGUE = `<!doctype html><meta http-equiv="Content-Security-Policy" content="${PREVIEW_POLICY}">${STORAGE_SHIM}`;

// Left in place, a byte order mark would sit mid-document as a zero-width space.
export function withoutBom(bytes: Uint8Array): Uint8Array {
  return bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? bytes.subarray(3) : bytes;
}
