// Tidio's public key (it is part of the script address, so it isn't a
// secret). The team replies from the Tidio inbox.
export const TIDIO_KEY =
  process.env.NEXT_PUBLIC_TIDIO_KEY ?? "ylsrgzhudne0uzfvxollqhoxm0v8nivm";

export const TIDIO_SCRIPT_SRC = `https://code.tidio.co/${TIDIO_KEY}.js`;

// While this is on <html>, globals.css keeps Tidio's widget invisible, so a
// chat loaded ahead of time doesn't flash its bubble before it is hidden.
const PRELOAD_ATTR = "data-chat-preload";

// Set once a button asks for the chat, so a preload finishing later opens it
// instead of hiding it.
let wanted = false;

function addScript() {
  if (document.querySelector(`script[src="${TIDIO_SCRIPT_SRC}"]`)) return;
  const script = document.createElement("script");
  script.src = TIDIO_SCRIPT_SRC;
  script.async = true;
  document.body.appendChild(script);
}

/** Lets Tidio's widget be seen again (see PRELOAD_ATTR). */
export function unhideChat() {
  document.documentElement.removeAttribute(PRELOAD_ATTR);
}

/**
 * Loads Tidio in the background without showing it, so a later openChat()
 * is near instant instead of waiting for the whole widget to download and
 * start. Safe to call any number of times.
 */
export function preloadChat() {
  if (window.tidioChatApi || wanted) return;
  if (document.querySelector(`script[src="${TIDIO_SCRIPT_SRC}"]`)) return;

  document.documentElement.setAttribute(PRELOAD_ATTR, "");
  document.addEventListener(
    "tidioChat-ready",
    () => {
      if (wanted) return; // openChat() is showing it
      window.tidioChatApi?.hide();
      unhideChat();
    },
    { once: true },
  );
  addScript();
}

/**
 * Opens the Tidio chat window from a button or link, on pages that don't
 * show the chat bubble (e.g. onboarding's "Speak with us").
 *
 * Loads Tidio's script first if this visit hasn't loaded it yet, then shows
 * the chat and opens its window. The bubble stays on the page afterwards so
 * the visitor can get back to the conversation. Resolves once the window is
 * open, so a button can show it is working until then.
 */
export function openChat(): Promise<void> {
  wanted = true;
  const reveal = () => {
    unhideChat();
    window.tidioChatApi?.show();
    window.tidioChatApi?.open();
  };

  if (window.tidioChatApi) {
    reveal();
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    document.addEventListener(
      "tidioChat-ready",
      () => {
        reveal();
        resolve();
      },
      { once: true },
    );
    addScript();
  });
}
