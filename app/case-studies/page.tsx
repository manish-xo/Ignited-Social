import type { Metadata } from "next";
import { publicPage } from "@/lib/seo";
import ProHeader from "@/components/layout/ProHeader/ProHeader";
import CaseStudiesBrowser from "./_components/CaseStudiesBrowser";

export const metadata: Metadata = publicPage({
  title: "Case studies",
  description:
    "Real accounts, real numbers. See how our Brand Managers helped 110+ creators, coaches and businesses grow on Instagram.",
  path: "/case-studies",
});

export default async function CaseStudiesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  // /case-studies?story=<slug> opens that client's story straight away
  // (linked from "The growth, up close" on the Home page).
  const { story } = await searchParams;
  return (
    <>
      <ProHeader />
      <main className="min-h-screen bg-canvas font-body tracking-tight text-ink">
        <CaseStudiesBrowser
          initialStory={typeof story === "string" ? story : undefined}
        />
      </main>
    </>
  );
}
