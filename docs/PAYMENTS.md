# Payment module: kya hua, kaise chalta hai, kya baaki hai

**Last update:** 23 Dec 2026
**Status:** Phase 1 se 5 ka code complete (emails aur doosre device se login chhod kar). Sandbox ka asli payment test aur PayPal mein webhook register karna baaki.
**Checklist (edge cases ke saath):** [PAYMENT-CHECKLIST.md](PAYMENT-CHECKLIST.md)
**Git:** abhi kuch bhi commit nahi hua hai.

## 1. Ab yahan se shuru karo

- [x] Lock wali migration testing database par lag gayi.
- [x] Purani 16 subscriptions ke price aur billing dates PayPal se sync ho gaye.
- [x] Webhook aur daily sync ka code (Phase 4).
- [x] Price final: Grow $97, Scale $147, pehle 7 din free.
- [x] Sandbox mein yahi plans `.env.local` mein lag gaye. Purane $139/$199 plans PayPal mein band.
- [x] Refund: customer request karta hai, admin approve ya reject karta hai. Automatic nahi.
- [x] Dobara aane wale ko trial nahi; refund approve hote hi access band; payment fail ka message aur "Pay now".
- [x] `signup_id` ab aisi jagah hai jise customer badal nahi sakta.
- [ ] **Admin banao** (section 7).
- [ ] **Sandbox test** khud karke dekho (section 7).
- [x] Sandbox webhook ngrok ke through register hua; asli events `processed`. ngrok URL badle to PayPal mein bhi badlo.
- [ ] Live webhook register karna (section 8, Phase 4).
- [ ] Code review karke commit karo.

> ⚠️ Terms page par abhi bhi likha hai ki signup karte hi pehle mahine ka payment katega. Ye 7 din free se alag hai; live se pehle text theek karna hai.

## 2. Phases ka status

| Phase | Kaam | Status |
|---|---|---|
| 1 | Database tables | ✅ Testing database par chal chuka |
| 2 | Billing structure aur PayPal gateway | ✅ Complete |
| 3 | Safe checkout, account security, naye table par shift | 🟡 Code, lock aur sync complete; asli payment test baaki |
| 4 | Webhook aur daily sync | 🟡 Code complete; PayPal mein register karna aur asli webhook test baaki |
| 5 | Refund, dashboard access, payment fail | 🟡 Code complete; asli refund aur asli failed payment ka test, emails baaki |
| 6 | Full testing, cleanup, live | ⬜ Shuru nahi hua |

## 3. Flow kaise chalta hai

```
/signup
  └─ POST /api/signup                         Signup save, checkout cookie milti hai
/payment  → PayPal button
  └─ POST /api/billing/subscriptions          server PayPal par subscription banata hai (pending)
       └─ user PayPal popup mein approve karta hai
  └─ POST /api/billing/subscriptions/confirm  server PayPal se check karke "active" karta hai
/Addons/payment/complete → /Dashboard-Setup/Setup
  └─ POST /api/account/create                 login banta hai
/onboarding → /dashboard/billing
  └─ POST /api/billing/cancel                 future billing band
```

Trial aur refund:

```
Din 1      subscribe, $0
Din 1-7    free; cancel kiya to kuch nahi katta
Din 8      PayPal khud $97 ya $147 kaatta hai, phir har mahine

Cancel ke baad → Billing page par "Request a refund" + reason
  └─ POST /api/billing/refunds             sirf request save hoti hai, paisa nahi jaata
/admin/refunds (sirf admin)
  └─ POST /api/admin/refunds/[id]
       ├─ approve   PayPal se poora payment wapas
       └─ reject    note zaroori, customer ko dikhta hai
```

- Refund sirf cancel ho chuki subscription ke **aakhri payment** ka maanga ja sakta hai.
- Ek payment ka refund do baar nahi ho sakta.
- PayPal payment ko review mein rakhe (`PENDING`) to refund nahi maanga ja sakta. Isi dauraan cancel karne par access turant band hota hai; payment baad mein aa jaaye to webhook refund request khud bana deta hai aur admin faisla karta hai. Reject karne par us mahine ka access wapas milta hai. Rules: [payments.ts](../lib/billing/payments.ts), [refunds.ts](../lib/billing/refunds.ts).
- Approve hote hi customer ka dashboard band ho jaata hai. PayPal ki website se kiya refund access band **nahi** karta.
- PayPal jawab na de to request "Refund in progress" rehti hai; dobara Approve karne se poori hoti hai.

Payment fail hone par:

```
PayPal har 5 din mein dobara try karta hai, zyada se zyada do baar
  └─ Billing page par laal message: kya hua, agla try kab, card kahan badle
Phir bhi fail → POST /api/billing/pay-overdue   "Pay $97 now": baaki paisa leta hai, subscription phir chalu
```

Dashboard kab khula hai ([access.ts](../lib/billing/access.ts)); band ho to sirf Billing page khulta hai:

| Situation | Dashboard |
|---|---|
| Plan chal raha hai | Khula |
| Cancel kiya | Trial ya paid date tak khula |
| Payment fail, pehle paisa de chuka hai | Paid date ke baad 10 din aur |
| Trial ke baad pehla hi payment fail | Trial khatam hote hi band |
| Refund approve | Turant band |

**Dobara aane wala customer:** email, Instagram username ya signup mein se kuch bhi pehle ke plan se mile to trial nahi milta. Use bina trial wala PayPal plan milta hai aur page par "Due today $97" dikhta hai.

Payment ke baad ki khabar (renewal, failed payment, PayPal ki website se cancel):

```
PayPal → POST /api/webhooks/paypal
  ├─ signature check (PayPal se poochkar)     nakli ho to 400, kuch save nahi hota
  ├─ payment_webhook_events mein save         same event dobara aaye to skip
  └─ PayPal se taaza status lekar subscriptions update
       └─ fail ho to error, isliye PayPal dobara bhejta hai

Roz subah 05:00 UTC → GET /api/cron/billing-sync
  ├─ adhoore webhooks dobara try
  └─ jinka renewal nikal chuka unka status PayPal se; 3 din purane adhoore checkout band
```

Upsell aur add-on ke steps abhi [config.ts](../lib/flow/config.ts) mein off hain.

### Code ki layers

```
API routes            request padhna, response dena
  └─ lib/billing      business rules (PayPal ya Supabase ka pata nahi)
       ├─ gateway.ts     payment provider ka interface  → lib/paypal/gateway.ts
       ├─ repository.ts  database ka interface          → Supabase
       └─ webhook-store.ts  webhook events ka interface → Supabase
```

**Naya gateway jodna ho to:** `lib/<naam>/gateway.ts` banao, [lib/billing/index.ts](../lib/billing/index.ts) mein jodo, aur checkout button lagao. Webhook ka URL apne aap `/api/webhooks/<naam>` ban jaata hai. Database aur billing rules nahi badlenge. Purane customers purane gateway par hi rahenge.

### Double payment kaise rukta hai

| Situation | Kya hota hai |
|---|---|
| Button dobara click kiya | Wahi pending subscription wapas milta hai |
| Do tabs ek saath | Database lock ek hi rakhta hai |
| Payment ke baad confirm fail | "Check my subscription again" button, naya payment nahi |
| Purana checkout baad mein approve kiya | Doosra plan chal raha ho to ye cancel ho jaata hai |

PayPal ka `PayPal-Request-Id` duplicate **nahi** rokta. Sandbox mein test kiya: same ID par bhi alag subscriptions bane. Isliye lock zaroori hai.

## 4. Files: kis order mein padhein

### Pehle ye 5 (asli logic yahin hai)

| # | File | Kya dekhna hai |
|---|---|---|
| 1 | [lib/billing/types.ts](../lib/billing/types.ts) | Subscription kya hota hai, uske statuses |
| 2 | [lib/billing/gateway.ts](../lib/billing/gateway.ts) | Har payment gateway ko kya karna aana chahiye |
| 3 | [lib/billing/service.ts](../lib/billing/service.ts) | **Sabse important.** Neeche functions ki list |
| 4 | [app/api/billing/subscriptions/route.ts](../app/api/billing/subscriptions/route.ts) | Subscription shuru karna |
| 5 | [app/api/billing/subscriptions/confirm/route.ts](../app/api/billing/subscriptions/confirm/route.ts) | Approve ke baad confirm karna |

`service.ts` ke functions:

| Function | Kaam |
|---|---|
| [startCheckout](../lib/billing/service.ts#L199) | Naya subscription banana, ya purana pending wala dena |
| [confirmCheckout](../lib/billing/service.ts#L262) | Owner aur status check karke active karna |
| [activate](../lib/billing/service.ts#L150) | Pakka karna ki customer ka ek hi plan chale |
| [syncSubscription](../lib/billing/service.ts#L311) | PayPal ka taaza status save karna (webhook yahi chalata hai) |
| [syncOverdue](../lib/billing/service.ts#L348) | Daily sync: jo webhook se chhoot gaya use theek karna |
| [cancelSubscriptions](../lib/billing/service.ts#L408) | Cancel; plan cancel ho to add-ons bhi |

### Nayi files

| File | Kaam |
|---|---|
| [lib/billing/repository.ts](../lib/billing/repository.ts) | `subscriptions` table ki saari queries |
| [lib/billing/refunds.ts](../lib/billing/refunds.ts) | Refund ke rules: request, approve, reject |
| [lib/billing/refund-store.ts](../lib/billing/refund-store.ts) | `subscription_refunds` table ki queries |
| [lib/auth/session.ts](../lib/auth/session.ts) | Kaun login hai, uska `signup_id`, aur kya wo admin hai |
| [app/admin/refunds/page.tsx](../app/admin/refunds/page.tsx) | Admin ka refund page |
| [RequestRefund.tsx](../app/dashboard/_components/billing/RequestRefund.tsx) | Customer ka "Request a refund" button |
| [api/billing/refunds](../app/api/billing/refunds/route.ts), [api/admin/refunds](../app/api/admin/refunds/%5Bid%5D/route.ts) | Refund ke API routes |
| [lib/billing/webhooks.ts](../lib/billing/webhooks.ts) | Webhook ke rules: ek hi baar process, fail ho to dobara |
| [lib/billing/webhook-store.ts](../lib/billing/webhook-store.ts) | `payment_webhook_events` table ki queries |
| [lib/billing/webhook-log.ts](../lib/billing/webhook-log.ts) | Har webhook ka har step console mein (`[webhook] ...`) |
| [lib/paypal/webhook.ts](../lib/paypal/webhook.ts) | PayPal ka signature check |
| [app/api/webhooks/[provider]/route.ts](../app/api/webhooks/%5Bprovider%5D/route.ts) | Webhook ka URL |
| [app/api/cron/billing-sync/route.ts](../app/api/cron/billing-sync/route.ts) | Daily sync ka URL |
| [lib/billing/access.ts](../lib/billing/access.ts) | Dashboard kab khula rahe, uska rule |
| [lib/paypal/payment-problem.ts](../lib/paypal/payment-problem.ts) | PayPal ke jawab se pata karna ki payment fail hua hai |
| [api/billing/pay-overdue](../app/api/billing/pay-overdue/route.ts) | "Pay now" ka API route |
| [PaymentProblem.tsx](../app/dashboard/_components/billing/PaymentProblem.tsx) | Payment fail ka message aur button |
| [lib/billing/errors.ts](../lib/billing/errors.ts), [http.ts](../lib/billing/http.ts) | Billing errors aur unke messages |
| [lib/billing/index.ts](../lib/billing/index.ts) | Gateway aur database yahin chune jaate hain |
| [lib/paypal/gateway.ts](../lib/paypal/gateway.ts) | PayPal ke API calls aur status ka matlab |
| [lib/paypal/catalog.ts](../lib/paypal/catalog.ts) | Kaunsa product kis PayPal plan ID par hai |
| [lib/flow/checkout.ts](../lib/flow/checkout.ts) | Kharidne ke baad agla step |
| [schema/checkout.ts](../schema/checkout.ts) | Request validation |
| [app/dashboard/lib/status.ts](../app/dashboard/lib/status.ts) | Hamare status ko dashboard ke naam mein badalna |
| [hook/useSubscriptionCheckout.ts](../hook/useSubscriptionCheckout.ts) | Teeno payment buttons ka common logic |
| [components/payment/ConfirmAgain.tsx](../components/payment/ConfirmAgain.tsx) | "Check my subscription again" button |
| [tests/](../tests/billing/service.test.ts) | 90 automated tests |

### Badli hui files

| File | Kya badla |
|---|---|
| [app/api/signup/route.ts](../app/api/signup/route.ts) | "Already registered" check naye table se |
| [app/api/account/create/route.ts](../app/api/account/create/route.ts) | Login sirf checkout wala browser bana sakta hai; admin ke email se password nahi badal sakta |
| [app/api/billing/cancel/route.ts](../app/api/billing/cancel/route.ts) | Naye billing service se cancel |
| [app/dashboard/lib/session.ts](../app/dashboard/lib/session.ts) | Plan naye table se |
| [app/dashboard/lib/get-billing-data.ts](../app/dashboard/lib/get-billing-data.ts) | Subscriptions naye table se, asli price |
| [app/payment/PaymentForm.tsx](../app/payment/PaymentForm.tsx), [page.tsx](../app/payment/page.tsx) | Naya checkout API |
| [UpsellSelector.tsx](../app/upsell/payment/success/UpsellSelector.tsx), [page.tsx](../app/upsell/payment/success/page.tsx) | Naya checkout API (step off hai) |
| [AddonSelector.tsx](../app/Addons/payment/addons/AddonSelector.tsx), [page.tsx](../app/Addons/payment/addons/page.tsx) | Naya checkout API (step off hai) |
| [lib/flow/session.ts](../lib/flow/session.ts) | Payment ke baad cookie 30 din, pehle 1 din |
| [lib/paypal/client.ts](../lib/paypal/client.ts) | 10 second timeout, saaf errors |
| `package.json` | `npm test` command |
| `vercel.json` | Daily sync ka schedule |
| [proxy.ts](../proxy.ts) | `/admin` ke liye login zaroori |
| [PaymentHistoryCard.tsx](../app/dashboard/_components/billing/PaymentHistoryCard.tsx), [CancelSubscriptions.tsx](../app/dashboard/_components/billing/CancelSubscriptions.tsx) | Refund button aur status; cancel ke baad confirmation ab gayab nahi hota |
| [Refund page](../app/Legal&Trust/Refund/page.tsx) | "Automatic refund" hata kar "team review karegi" |

`package-lock.json` mein bhi changes dikhenge; wo is kaam se pehle ke hain.

### Hatai gayi files (git history mein hain)

- `app/api/create-subscription/route.ts`
- `app/api/upsell/create-subscription/route.ts`
- `app/api/addons/create-subscription/route.ts`
- `schema/paypal-subscription.ts`, `schema/paypal-upsell.ts`, `schema/paypal-addons.ts`

Ye purane tables mein likhte the. Stripe ka koi code nahi hataya gaya.

### Ek login, kai Instagram accounts (main branch se merge hua)

- Har Instagram account ki apni `Signup` row, apna plan aur apni onboarding hoti hai. Kaun sa account khula hai, ye [lib/accounts.ts](../lib/accounts.ts) tay karta hai; cancel, refund, pay aur plan change usi account par hote hain.
- **Account add karna:** [account-actions.ts](../app/dashboard/(app)/account-actions.ts). Checkout server banata hai (`billing.startCheckout`), trial nahi milta. Payment ke baad browser band ho jaaye to webhook account jod deta hai.
- **Grow/Scale badalna:** [change-plan](../app/api/billing/change-plan/route.ts) → PayPal par approval → [return](../app/api/billing/change-plan/return/route.ts). Plan tabhi badalta hai jab PayPal khud bole.
- **Invoices (PDF):** [invoices](../app/api/billing/invoices/[id]/route.ts).

## 5. Database

```
Signup ──< subscriptions ──< subscription_refunds
payment_webhook_events (alag; provider + event_id se unique)
```

| Migration | Kaam | Testing DB par |
|---|---|---|
| [multiple_instagram_accounts.sql](../supabase/migrations/20261221000000_multiple_instagram_accounts.sql) | Team ka: ek login, kai accounts | ✅ |
| [manager_rating_comment.sql](../supabase/migrations/20261222000000_manager_rating_comment.sql) | Team ka: Brand Manager ka feedback | ✅ |
| [paypal_upsells_addons.sql](../supabase/migrations/20261222000050_paypal_upsells_addons.sql) | Purane tables ka record | ✅ |
| [subscriptions.sql](../supabase/migrations/20261222000100_subscriptions.sql) | Har gateway ke liye ek table, 16 rows copy | ✅ |
| [subscription_refunds.sql](../supabase/migrations/20261222000200_subscription_refunds.sql) | Refunds ka table | ✅ |
| [payment_webhook_events.sql](../supabase/migrations/20261222000300_payment_webhook_events.sql) | Webhook events | ✅ |
| [one_open_subscription.sql](../supabase/migrations/20261223000000_one_open_subscription.sql) | Ek customer, ek chalu plan ka lock | ✅ |
| [refund_requests.sql](../supabase/migrations/20261223000100_refund_requests.sql) | Refund ka reason, admin ka faisla | ✅ |
| [signup_id_app_metadata.sql](../supabase/migrations/20261223000200_signup_id_app_metadata.sql) | `signup_id` ko safe jagah copy karna | ✅ |

- App ab `paypal_subscriptions`, `paypal_upsells`, `paypal_addons` aur `subscription_cancellations` use nahi karti. Data surakshit hai; hatane ka faisla baad mein.
- Purani 16 subscriptions apne purane price ($139/$199, ek $97) par hi chalti hain. Unke plans band karne se un par asar nahi pada.
- Live database par ye saari migrations isi order mein chalengi.
- Testing database ke 24 logins mein se 13 link hue. Baaki 11 ka signup pehle hi delete ho chuka tha, isliye unhe sirf Billing page dikhega.

## 6. Kya test hua

| Check | Result |
|---|---|
| `npm test` | 90/90 pass |
| Local server + PayPal sandbox: signup, start, retry, plan badalna, galat owner, bina payment login | 17/17 pass |
| Webhook URL: kachra, bina signature, nakli signature (PayPal sandbox se check) | Sab refuse hue |
| Daily sync URL: bina ya galat secret refuse, sahi secret par chala | Pass |
| Refund: login, admin role, reason, reject, PayPal ka mana karna, asli browser mein (safal approve sirf automated test mein) | 29/29 pass |
| Naya checkout PayPal mein: 7 din $0, phir $97/mahina | Pass |
| `signup_id` badalna, admin ka email, access lock, dobara aane wala customer, "Pay now", asli browser mein message | 32/32 pass |
| Webhook table aur daily sync ki query, testing database par | Pass |
| TypeScript, `next build` | Pass |
| Migrations, in-memory Postgres par | Pass |

**Test nahi hua:** asli payment ke baad account banana, asli payment ka refund (paisa sach mein wapas jaana), aur asli failed payment par "Pay now". Section 7 isi ke liye hai. Sandbox buyer se 7 din wala Grow plan approve ho chuka hai, aur PayPal ke asli webhooks (`CREATED`, `ACTIVATED`, `PAYMENT.SALE.PENDING`) sahi process hue.

`npm run lint` mein 69 errors hain (kaam shuru hone par 71 the). Payment ke backend code mein koi nahi.

## 7. Sandbox test: khud kaise karein

1. Naye email aur Instagram username se `/signup`.
2. `/payment` par PayPal **sandbox buyer** account se subscribe karo.
3. Supabase ke `subscriptions` table mein row `active` honi chahiye.
4. Password banao, onboarding poora karo, `/dashboard/billing` kholo. Plan aur price check karo.
5. Naye email se do tabs mein `/payment` kholo aur dono mein PayPal button dabao. `subscriptions` mein us signup ka ek hi `pending` plan hona chahiye.
6. Billing page se cancel karo. Status `cancelled` ho aur `paid_until` mein end date rahe.

### Admin banana

1. Supabase → Authentication → Users mein admin ka user banao (ya jo pehle se hai use lo).
2. SQL Editor mein chalao, apna email daal kar:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}') || '{"role": "admin"}'
where email = 'admin@example.com';
```

3. Us user se logout karke `/dashboard/login` par dobara login karo, phir `/admin/refunds` kholo.

Admin hatane ke liye: `set raw_app_meta_data = raw_app_meta_data - 'role'`.

### Refund test

Trial mein koi payment nahi hota, isliye 7 din wala plan 8ve din se pehle refund test ke kaam ka nahi. Kisi purani sandbox subscription ko (jiska payment ho chuka hai) uske login se cancel karo, refund maango, aur admin se approve karo. PayPal sandbox mein refund dikhna chahiye.

## 8. Pending kaam

### Phase 4: Webhook chalu karna

Code ban chuka hai. Ye steps tab honge jab app kisi public HTTPS URL par ho:

1. [PayPal Developer Dashboard](https://developer.paypal.com/dashboard/) → Apps & Credentials → **Sandbox** → apni app → Webhooks → **Add Webhook**.
2. URL: `https://<tumhara-domain>/api/webhooks/paypal`
3. Ye events chuno:
   - `BILLING.SUBSCRIPTION.ACTIVATED`, `UPDATED`, `CANCELLED`, `SUSPENDED`, `EXPIRED`, `PAYMENT.FAILED`
   - `PAYMENT.SALE.COMPLETED`, `DENIED`, `PENDING`, `REFUNDED`, `REVERSED`
4. Webhook ID ko hosting par `PAYPAL_WEBHOOK_ID` mein daalo.
5. Hosting par `CRON_SECRET` mein ek lamba random text daalo. Iske bina daily sync nahi chalega.
6. Sandbox buyer se subscribe karke dekho ki `payment_webhook_events` mein rows `processed` hain.

- [ ] Step 6 mein `PAYMENT.SALE.*` wali row ka `provider_subscription_id` bhara hona chahiye. PayPal ke docs mein iska field saaf nahi likha, isliye asli event se confirm karna hai.

PayPal ke "Webhooks simulator" ke events signature check mein fail honge. Ye normal hai; asli sandbox payment se test karo.

Webhook register hone tak renewal ya PayPal ki website se kiya cancel hamare database mein sirf daily sync se aayega, aur wo bhi renewal date nikalne ke baad. Billing page status PayPal se live padhta hai.

### Phase 5: Refund aur access
- [x] Refund request, aur admin ka approve/reject
- [ ] Nayi refund request aane par admin ko email (abhi `/admin/refunds` khol kar dekhna padta hai)
- [x] Cancel karke dobara aane wale ko phir se 7 din free na mile
- [x] Paid period khatam hone par sirf billing page khule
- [x] Payment fail hone par message, aur wahin se payment
- [x] **Security:** `signup_id` ab `app_metadata` mein hai; customer ise badal nahi sakta
- [ ] Seedha dashboard se plan restart karna
- [ ] **Security:** signup par email verification
- [ ] Payment ke baad doosre device se login banane ka rasta (email link)

### Phase 6: Live
- [ ] Bache hue tests aur lint errors
- [ ] Unused one-time payment code hatana: `lib/paypal/order.ts`, `lib/paypal/paypal.ts`, `app/action.ts`, `components/PayPalCheckout.tsx`
- [ ] Live PayPal credentials, plans aur webhook; `PAYPAL_ENV=live`
- [ ] Hosting par env variables: Supabase, PayPal (4 plan IDs: `NEXT_PUBLIC_PAYPAL_PLAN_ID_GROW`, `_SCALE`, `_GROW_NO_TRIAL`, `_SCALE_NO_TRIAL`), `FLOW_COOKIE_SECRET`, `INSTAGRAM_CREDENTIALS_KEY`, `PAYPAL_WEBHOOK_ID`, `CRON_SECRET`, `NEXT_PUBLIC_SITE_URL`
- [ ] Testing database ka password reset karna (chat mein share hua tha)
- [ ] Ek asli payment, cancel aur refund

## 9. Kaam ke commands

```powershell
npm test                 # billing tests
npx tsc --noEmit         # TypeScript check
npm run build            # production build
git status               # saari badli files
git diff lib app hook    # badla hua code (nayi files isme nahi dikhtin)
```
