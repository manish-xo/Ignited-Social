"use client";

import { usePathname } from "next/navigation";
import ChatWidget from "@/app/hello/ChatWidget";

// The public pages that show the chat bubble. A path matches when it is
// one of these or sits under one (e.g. /case-studies/some-story).
//
// Left out on purpose: signup, payment and the steps after them (nothing
// should pull attention away from checkout), onboarding and the dashboard.
// /hello renders the chat itself.
const CHAT_PAGES = [
  "/price",
  "/service",
  "/case-studies",
  "/audiences",
  "/audience-journey",
  "/audience-journey-v2",
  "/contact",
  "/Legal&Trust",
];

function showsChat(pathname: string) {
  if (pathname === "/") return true;
  // The address bar may hold "&" as "%26".
  const path = decodeURIComponent(pathname);
  return CHAT_PAGES.some(
    (page) => path === page || path.startsWith(`${page}/`),
  );
}

/** The Tidio chat bubble, on the main public pages only. */
export default function SiteChat() {
  const pathname = usePathname();
  return showsChat(pathname) ? <ChatWidget /> : null;
}
