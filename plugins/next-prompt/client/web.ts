import { Platform } from "react-native";
type Field = Events & {
  parentElement: Field | null;
  value?: string;
  textContent: string | null;
  disabled?: boolean;
  readOnly?: boolean;
  isConnected: boolean;
  getClientRects(): ArrayLike<unknown>;
  isContentEditable: boolean;
  getAttribute(k: string): string | null;
  setAttribute(k: string, v: string): void;
  removeAttribute(k: string): void;
  querySelectorAll(s: string): ArrayLike<Field>;
};
type Key = {
  key: string;
  target: Field;
  keyCode: number;
  isComposing: boolean;
  repeat: boolean;
  defaultPrevented: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  preventDefault(): void;
  stopPropagation(): void;
};
declare const document: {
  visibilityState: string;
  activeElement: Field | null;
  querySelector(s: string): Field | null;
  body: Field;
};
declare const MutationObserver: new (cb: () => void) => {
  observe(f: Field, o: object): void;
  disconnect(): void;
};
interface Events {
  addEventListener(k: string, h: (e: Key) => void, c?: boolean): void;
  removeEventListener(k: string, h: (e: Key) => void, c?: boolean): void;
}
const editors =
  "textarea[data-composer-input], [data-prompt-editor][contenteditable=true]";
function locate(anchor: Field) {
  for (
    let scope = anchor.parentElement;
    scope && scope !== document.body;
    scope = scope.parentElement
  ) {
    const fields = scope.querySelectorAll(editors);
    if (fields.length) {
      if (
        scope.querySelectorAll('[data-testid="agent-chat-scroll"]').length >
          1 ||
        fields.length !== 1 ||
        scope.querySelectorAll('[data-testid^="next-prompt-anchor-"]')
          .length !== 1
      )
        return null;
      return fields[0];
    }
  }
  return null;
}
function findEditor(anchorId: string) {
  const marker = document.querySelector('[data-testid="' + anchorId + '"]');
  const editor = marker && locate(marker);
  return editor && marker ? { anchor: marker, field: editor } : null;
}
function emptyEditor(field: Field) {
  return field.value !== undefined
    ? field.value === "" && !field.readOnly && !field.disabled
    : field.isContentEditable &&
        field.getAttribute("data-empty") !== null &&
        !field.textContent;
}
// A mounted web composer can live inside a hidden tab or a background window.
export function canAutoPredict(anchorId: string) {
  if (Platform.OS !== "web") return true;
  if (document.visibilityState !== "visible") return false;
  const editor = findEditor(anchorId)?.field;
  return !!editor && editor.getClientRects().length > 0 && emptyEditor(editor);
}
export function attach(
  anchorId: string,
  text: string,
  accept: () => boolean,
  dismiss: () => void,
  inline: (shown: boolean) => void
) {
  if (Platform.OS !== "web") return;
  const match = findEditor(anchorId);
  if (!match) return;
  const { anchor, field } = match;
  const attr = field.value === undefined ? "aria-placeholder" : "placeholder";
  const shown = text + "   ⇥ Tab";
  let previous = field.getAttribute(attr);
  if (!emptyEditor(field)) {
    if (field.value ?? field.textContent) dismiss();
    return;
  }
  let stopped = false;
  function restore() {
    if (field.getAttribute(attr) !== shown) return;
    if (previous === null) field.removeAttribute(attr);
    else field.setAttribute(attr, previous);
  }
  function hide() {
    stop();
    dismiss();
  }
  function key(e: Key) {
    if (
      stopped ||
      !anchor.isConnected ||
      !field.isConnected ||
      e.target !== field ||
      document.activeElement !== field ||
      (e.key !== "Tab" && e.key !== "Escape") ||
      e.isComposing ||
      e.keyCode === 229 ||
      e.defaultPrevented ||
      e.repeat ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      field.getAttribute(attr) !== shown ||
      !emptyEditor(field) ||
      locate(anchor) !== field ||
      document.querySelector(
        '[role="listbox"],[role="menu"],[aria-modal="true"]'
      )
    )
      return;
    if (e.key === "Tab" && !accept()) {
      hide();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    hide();
  }
  const observer = new MutationObserver(() => {
    if (stopped) return;
    if (!anchor.isConnected || !field.isConnected) {
      stop();
      inline(false);
      return;
    }
    if (!emptyEditor(field)) {
      if (field.value ?? field.textContent) hide();
      else {
        stop();
        inline(false);
      }
      return;
    }
    if (field.getAttribute(attr) !== shown) {
      previous = field.getAttribute(attr);
      field.setAttribute(attr, shown);
    }
  });
  const dismissEvents = ["input", "beforeinput", "compositionstart"];
  function stop() {
    stopped = true;
    observer.disconnect();
    restore();
    field.removeEventListener("keydown", key, true);
    for (const name of dismissEvents)
      field.removeEventListener(name, hide, true);
  }
  field.setAttribute(attr, shown);
  observer.observe(field, {
    attributes: true,
    attributeFilter: [attr, "data-empty", "readonly", "disabled"],
    childList: true,
    subtree: true,
  });
  field.addEventListener("keydown", key, true);
  for (const name of dismissEvents) field.addEventListener(name, hide, true);
  inline(true);
  return () => {
    stop();
    inline(false);
  };
}
