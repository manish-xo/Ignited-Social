// Tidio's public key (it is part of the script address, so it isn't a
// secret). The team replies from the Tidio inbox.
export const TIDIO_KEY =
  process.env.NEXT_PUBLIC_TIDIO_KEY ?? "ylsrgzhudne0uzfvxollqhoxm0v8nivm";

export const TIDIO_SCRIPT_SRC = `https://code.tidio.co/${TIDIO_KEY}.js`;

/**
 * Opens the Tidio chat window from a button or link, on pages that don't
 * show the chat bubble (e.g. onboarding's "Speak with us").
 *
 * Loads Tidio's script first if this visit hasn't loaded it yet, then shows
 * the chat and opens its window. The bubble stays on the page afterwards so
 * the visitor can get back to the conversation.
 */
export function openChat() {
  const reveal = () => {
    window.tidioChatApi?.show();
    window.tidioChatApi?.open();
  };

  if (window.tidioChatApi) return reveal();

  document.addEventListener("tidioChat-ready", reveal, { once: true });
  if (!document.querySelector(`script[src="${TIDIO_SCRIPT_SRC}"]`)) {
    const script = document.createElement("script");
    script.src = TIDIO_SCRIPT_SRC;
    script.async = true;
    document.body.appendChild(script);
  }
}
