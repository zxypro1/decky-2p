import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";
import { ModalRoot, showModal } from "@decky/ui";

// Quick Access is a separate, clipped Steam window. Let Steam own the modal
// and the controller focus tree. Only mount one live panel across both windows.
let current: ReturnType<typeof showModal> | undefined;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(fn => fn());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};
const isFull = () => !!current;
export const useFullWindow = () => useSyncExternalStore(subscribe, isFull);

export function closeWindow() {
  current?.Close();
}

export function openWindow(content: ReactNode) {
  if (current) return;
  const handle = showModal(
    <ModalRoot bAllowFullSize bHideCloseIcon bDisableBackgroundDismiss
      modalClassName="twoPWindow" onCancel={closeWindow} onEscKeypress={closeWindow}>
      {content}
    </ModalRoot>,
    undefined, { strTitle: "2P", bNeverPopOut: true, bHideActionIcons: true }
  );
  current = handle;
  notify();
  void handle.ClosedPromise.then(() => {
    if (current !== handle) return;
    current = undefined;
    notify();
  });
}
