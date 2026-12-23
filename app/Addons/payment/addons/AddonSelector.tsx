// "use client";

// import { useState } from "react";
// import { useRouter } from "next/navigation";
// import axios from "axios";
// import { ArrowRight } from "lucide-react";

// interface AddonView {
//   slug: string;
//   name: string;
//   monthlyPrice: number;
//   description: string;
//   recommended: boolean;
// }

// interface AddonSelectorProps {
//   offers: AddonView[];
//   customerId: string;
//   plan: string;
//   username: string;
// }

// export default function AddonSelector({
//   offers,
//   customerId,
//   plan,
//   username,
// }: AddonSelectorProps) {
//   const router = useRouter();
//   // Single selection instead of a Set — only one add-on can be active
//   // at a time. null = nothing picked.
//   const [selected, setSelected] = useState<Set<string>>(new Set());
//   const [submitting, setSubmitting] = useState(false);
//   const [error, setError] = useState<string | null>(null);

//   // const selectedOffer = offers.find((o) => o.slug === selected) ?? null;
//   const selectedOffers = offers.filter((o) => selected.has(o.slug));
//   const total = selectedOffers.reduce((sum, o) => sum + o.monthlyPrice, 0);

//   // Clicking the already-selected card deselects it (so "nothing added"
//   // stays reachable), clicking a different one swaps the selection —
//   // never adds a second one.
//   const choose = (slug: string) => {
//     setSelected((prev) => {
//       const next = new Set(prev);
//       if (next.has(slug)) {
//         next.delete(slug);
//       } else {
//         next.add(slug);
//       }

//       return next;
//     });
//   };

//   const goToDashboard = (addedSlug: string[]) => {
//     const params = new URLSearchParams({ plan, username });

//     if (addedSlug.length) params.set("addons", addedSlug.join(","));
//     router.push(`/dashboard?${params.toString()}`);
//   };

//   const handleAdd = async () => {
//     if (selectedOffers.length === 0) {
//       goToDashboard([]);
//       return;
//     }

//     setSubmitting(true);
//     setError(null);

//     try {
//       await axios.post("/api/addons/charge", {
//         customerId,
//         offerSlugs: selectedOffers.map((o) => o.slug),
//       });
//       goToDashboard(selectedOffers.map((o) => o.slug));
//     } catch (err: any) {
//       setError(
//         err.response?.data?.message ??
//           "Couldn't charge your card on file. Please try again.",
//       );
//       setSubmitting(false);
//     }
//   };

//   const handleSkip = () => goToDashboard([]);

//   return (
//     <div className="mt-8">
//       <div className="space-y-3">
//         {offers.map((offer) => {
//           const isSelected = selected.has(offer.slug);
//           return (
//             <button
//               key={offer.slug}
//               type="button"
//               onClick={() => choose(offer.slug)}
//               className={`w-full rounded-2xl border-2 p-5 text-left transition-colors ${
//                 isSelected
//                   ? "border-action bg-action-tint-bg shadow-sm"
//                   : "border-border bg-white/60 hover:border-border"
//               }`}
//             >
//               <div className="flex items-start justify-between gap-4">
//                 <div className="flex items-start gap-3">
//                   <span
//                     className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
//                       isSelected ? "border-action" : "border-border bg-white"
//                     }`}
//                   >
//                     {isSelected && (
//                       <span className="h-2.5 w-2.5 rounded-full bg-action" />
//                     )}
//                   </span>
//                   <div>
//                     <div className="flex items-center gap-2">
//                       <p className="text-sm sm:text-[1rem] font-[700] text-ink">
//                         {offer.name}
//                       </p>
//                       {offer.recommended && (
//                         <span className="rounded-full bg-action-tint-bg px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide text-action">
//                           Recommended
//                         </span>
//                       )}
//                     </div>
//                     <p className="mt-1 text-xs text-secondary">
//                       {offer.description}
//                     </p>
//                   </div>
//                 </div>
//                 <p className="shrink-0 text-sm font-semibold text-ink">
//                   ${offer.monthlyPrice}
//                   <span className="text-xs font-normal text-muted">/mo</span>
//                 </p>
//               </div>
//             </button>
//           );
//         })}
//       </div>

//       <div
//         className={`${selectedOffer ? "border-2 border-dashed border-action-on-dark" : "border-2 border-dashed border-action-tint"} mt-4 flex items-center justify-between rounded-xl bg-action/5 px-4 py-4  text-sm`}
//       >
//         <span className="text-muted">
//           {!selectedOffer
//             ? "Nothing added — that's fine too"
//             : selectedOffer.name}
//         </span>
//         {selectedOffer && (
//           <span className="text-xl font-[800] text-ink">
//             ${selectedOffer.monthlyPrice}
//             <span className="text-sm font-[400] text-muted">/mo</span>
//           </span>
//         )}
//       </div>

//       {error && (
//         <p className="mt-3 rounded-lg bg-danger/10 px-3 py-2.5 text-sm text-danger">
//           {error}
//         </p>
//       )}

//       <button
//         type="button"
//         onClick={handleAdd}
//         disabled={submitting}
//         className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-action text-sm font-semibold text-white transition-colors hover:bg-action-hover disabled:opacity-60"
//       >
//         {submitting
//           ? "Adding..."
//           : selectedOffer
//             ? "Add to my plan"
//             : "Continue to setup"}
//         {!submitting && <ArrowRight size={15} />}
//       </button>

//       {selectedOffer && (
//         <button
//           type="button"
//           onClick={handleSkip}
//           disabled={submitting}
//           className="mt-2 flex h-11 w-full items-center justify-center rounded-xl border border-border text-sm font-medium text-ink hover:bg-border/20 disabled:opacity-60"
//         >
//           Continue without add-ons
//         </button>
//       )}

//       <p className="mt-3 text-center text-xs text-muted">
//         Add-ons bill with your subscription. Remove any time from your
//         dashboard.
//       </p>
//     </div>
//   );
// }

"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { ArrowRight } from "lucide-react";
import { PayPalScriptProvider, PayPalButtons } from "@paypal/react-paypal-js";
import { useAppDispatch, useAppSelector } from "@/libs/store";
import { setAddons } from "@/libs/dataslice";
import ConfirmAgain from "@/components/payment/ConfirmAgain";
import { useSubscriptionCheckout } from "@/hook/useSubscriptionCheckout";

interface AddonView {
  slug: "targeted-comments" | "dm-new-followers";
  name: string;
  monthlyPrice: number;
  description: string;
  recommended: boolean;
}

interface AddonSelectorProps {
  offers: AddonView[];
  customerId: string;
  plan: string;
  username: string;
}

export default function AddonSelector({
  offers,
  customerId,
  plan,
  username: usernameFromUrl,
}: AddonSelectorProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  // Payment/signup are in Redux; prefer them over the URL fallback.
  const payment = useAppSelector((state) => state.dataSlice.payment);
  const signup = useAppSelector((state) => state.dataSlice.signup);
  const username = payment?.username || signup?.username || usernameFromUrl;
  const email = payment?.email || signup?.email;
  // Back to multi-select — any number of add-ons can be active at once.
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const selectedOffers = offers.filter((o) => selected.has(o.slug));
  const total = selectedOffers.reduce((sum, o) => sum + o.monthlyPrice, 0);

  // Toggling one no longer clears the others — each card is independent.
  const choose = (slug: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  };

  // PayPalButtons can hold on to the callbacks from its first render, so read
  // the current selection through a ref.
  const selectionRef = useRef({ selectedOffers, total });
  selectionRef.current = { selectedOffers, total };

  // Saved in the database by the API; keep a copy in Redux too.
  const checkout = useSubscriptionCheckout((subscriptionId) => {
    const { selectedOffers, total } = selectionRef.current;
    dispatch(
      setAddons({
        addonSubscriptionId: subscriptionId,
        parentSubscriptionId: customerId,
        addons: selectedOffers.map((o) => o.slug),
        addonNames: selectedOffers.map((o) => o.name),
        monthlyAmount: total,
        username,
        email: email ?? "",
        paymentMethod: "paypal",
        status: "active",
      }),
    );
  });
  const { submitting, setSubmitting, error, setError } = checkout;

  // With or without add-ons, the next step is the "Setup complete" page.
  const goToComplete = (addedSlugs: string[]) => {
    const params = new URLSearchParams({ plan, username });
    if (addedSlugs.length) params.set("addons", addedSlugs.join(","));
    // replace: Back mustn't return to the add-ons form.
    router.replace(`/Addons/payment/complete?${params.toString()}`);
  };

  // Skipping still goes through the server, which moves the funnel pass on
  // to "setup complete" (and locks this page).
  const handleSkip = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await axios.post("/api/flow/skip", { step: "addons" });
      goToComplete([]);
    } catch (err: any) {
      const next = err.response?.data?.next;
      if (next) return router.replace(next);
      setError("Couldn't continue. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-8">
      <div className="space-y-3">
        {offers.map((offer) => {
          const isSelected = selected.has(offer.slug);
          return (
            <button
              key={offer.slug}
              type="button"
              onClick={() => choose(offer.slug)}
              className={`w-full box-border rounded-2xl border-2 p-5 text-left transition-colors ${
                isSelected
                  ? "border-action bg-action-tint-bg shadow-sm"
                  : "border-border bg-white/60 hover:border-border"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  {/* rounded-md instead of rounded-full — reads as a
                      checkbox now, not a radio, matching multi-select */}
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 ${
                      isSelected
                        ? "border-action bg-action"
                        : "border-border bg-white"
                    }`}
                  >
                    {isSelected && (
                      <span className="h-2.5 w-2.5 rounded-sm bg-white" />
                    )}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm sm:text-[1rem] font-[700] text-ink">
                        {offer.name}
                      </p>
                      {offer.recommended && (
                        <span className="rounded-full bg-action-tint-bg px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wide text-action">
                          Recommended
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-secondary">
                      {offer.description}
                    </p>
                  </div>
                </div>
                <p className="shrink-0 text-sm font-semibold text-ink">
                  ${offer.monthlyPrice}
                  <span className="text-xs font-normal text-muted">/mo</span>
                </p>
              </div>
            </button>
          );
        })}
      </div>

      <div
        className={`${
          selectedOffers.length > 0
            ? "border-2 border-dashed border-action-on-dark"
            : "border-2 border-dashed border-action-tint"
        } mt-4 flex items-center justify-between gap-3 rounded-xl bg-action/5 px-4 py-4 text-sm`}
      >
        <span className="text-muted">
          {selectedOffers.length === 0
            ? "Nothing added — that's fine too"
            : selectedOffers.map((o) => o.name).join(", ")}
        </span>
        {selectedOffers.length > 0 && (
          <span className="shrink-0 text-xl font-[800] text-ink">
            ${total}
            <span className="text-sm font-[400] text-muted">/mo</span>
          </span>
        )}
      </div>

      {error && (
        <p className="mt-3 rounded-lg bg-danger/10 px-3 py-2.5 text-sm text-danger">
          {error}
        </p>
      )}

      {selectedOffers.length === 0 ? (
        <button
          type="button"
          onClick={handleSkip}
          className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-action text-sm font-semibold text-white transition-colors hover:bg-action-hover disabled:opacity-60"
        >
          Continue to setup
          <ArrowRight size={15} />
        </button>
      ) : (
        <div className="mt-4">
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
            Secure checkout via PayPal
          </p>
          {checkout.retry ? (
            <ConfirmAgain onRetry={checkout.retry} disabled={submitting} />
          ) : (
            <div className={submitting ? "pointer-events-none opacity-40" : ""}>
              <PayPalScriptProvider
                options={{
                  clientId: process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID as string,
                  vault: true,
                  intent: "subscription",
                }}
              >
                <PayPalButtons
                  style={{
                    layout: "vertical",
                    shape: "pill",
                    label: "subscribe",
                  }}
                  createSubscription={() => {
                    const items = selectionRef.current.selectedOffers.map(
                      (o) => o.slug,
                    );
                    return items.length
                      ? checkout.start({ kind: "addon", items })
                      : Promise.reject(new Error("No add-ons selected"));
                  }}
                  onApprove={async (data) => {
                    if (data.subscriptionID) {
                      await checkout.approve(data.subscriptionID);
                    }
                  }}
                  onError={checkout.fail}
                />
              </PayPalScriptProvider>
            </div>
          )}
        </div>
      )}

      {selectedOffers.length > 0 && (
        <button
          type="button"
          onClick={handleSkip}
          disabled={submitting}
          className="mt-2 flex h-11 w-full items-center justify-center rounded-xl border border-border text-sm font-medium text-ink hover:bg-border/20 disabled:opacity-60"
        >
          Continue without add-ons
        </button>
      )}

      <p className="mt-3 text-center text-xs text-muted">
        Add-ons bill with your subscription. Remove any time from your
        dashboard.
      </p>
    </div>
  );
}
