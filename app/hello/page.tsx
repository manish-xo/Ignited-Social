import type { Metadata } from "next";
import { privatePage } from "@/lib/seo";
import ChatWidget from "./ChatWidget";

export const metadata: Metadata = privatePage("Hello from your Brand Manager");

/** An empty page with the Brand Manager chat launcher in the corner. */
export default function HelloPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-5 font-body text-ink">
      <ChatWidget />
    </main>
  );
}
