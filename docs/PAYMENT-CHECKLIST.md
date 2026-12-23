# Payment checklist: features aur edge cases

**Last update:** 23 Dec 2026 (dusri list; pehli list ke baad G2, access, trial aur payment-fail ka kaam poora hua). Technical details [PAYMENTS.md](PAYMENTS.md) mein hain.

| Nishaan | Matlab |
|---|---|
| ✅ | Bana hai aur test hua hai |
| 🔵 | Bana hai, par asli PayPal payment ya webhook se test nahi hua |
| 🟡 | Aadha bana hai |
| ❌ | Nahi bana |
| ⏭️ | Tumne abhi skip kiya |

**Kab:** 🔴 live se pehle zaroori · 🟠 live se pehle ho to behtar · 🟢 baad mein

🆕 = is baar badla

## 1. Signup aur checkout

| ID | Situation | Kya hota hai / kya hona chahiye | Status | Kab |
|---|---|---|---|---|
| A1 | Normal signup → PayPal → subscribe | Pehle 7 din $0, phir $97 ya $147 har mahine. **Grow, sandbox buyer se test hua** | ✅ | |
| A2 | Subscribe button do baar dabaya | Wahi checkout milta hai, doosra nahi banta | ✅ | |
| A3 | Do tabs mein ek saath subscribe | Database ek hi plan rakhta hai | ✅ | |
| A4 | PayPal popup band kar diya | Kuch nahi katta, dobara try kar sakta hai | 🔵 | 🔴 |
| A5 | Approve kiya, par hamara server confirm nahi kar paya | "Check my subscription again" button, dobara payment nahi | 🔵 | 🔴 |
| A6 | Approve ke baad browser band, **usi browser** mein wapas aaya | Wahin se aage badhta hai | 🔵 | 🔴 |
| A7 | Approve ke baad browser band, **doosre device** se aaya | "Already registered" dikhta hai aur login nahi bana pata, jabki paisa katega. Email link se account banna chahiye | ❌ | 🔴 |
| A8 | Checkout beech mein Grow se Scale badla | Purana checkout band, naya banta hai | ✅ | |
| A9 | Purane price wala adhoora checkout | Dobara use nahi hota, naye price par naya banta hai | ✅ | |
| A10 | Kisi aur ki subscription ID bheji | Refuse | ✅ | |
| A11 | Paid email ya Instagram username se dobara signup | "Already registered" | ✅ | |
| A12 | Website ka price aur PayPal plan ka price alag ho gaya | Pehle ho chuka hai ($97 dikha, $139 katta). Automatic check hona chahiye jo galat plan par checkout roke | ❌ | 🔴 |
| A13 | Doosre ke email se signup | Email verify nahi hota | ❌ | 🟠 |
| A14 | PayPal ka button load hi na ho (ad blocker, slow net) | Khaali jagah dikhti hai, koi message nahi | ❌ | 🟠 |
| A15 | Customer ka country list mein nahi hai | Sirf 8 countries hain, use galat country chunni padti hai | 🟡 | 🟠 |
| A16 | Bot ya koi baar-baar signup/checkout request bheje | Koi rate limit nahi hai | ❌ | 🟠 |

## 2. Free trial

| ID | Situation | Kya hota hai / kya hona chahiye | Status | Kab |
|---|---|---|---|---|
| B1 | Trial mein $0, 8ve din pehla payment | PayPal plan mein yahi set hai | 🔵 | 🔴 |
| B2 | Trial mein cancel kiya | Kuch nahi katta, trial ke end tak access. **Asli sandbox subscription se test hua** | ✅ | |
| B3 🆕 | Cancel karke dobara aaya | Trial nahi milta. Page par "Restart your plan" aur "Due today $97" (ya $147) dikhta hai | ✅ | |
| B4 🆕 | Naye email se, par **wahi Instagram username** | Trial nahi milta | ✅ | |
| B5 | Trial khatam hone se pehle reminder email | Hum koi email nahi bhejte. Kai jagah ye niyam bhi hai, apne liye check karna | ❌ | 🟠 |
| B6 🆕 | Naya email **aur** naya Instagram username | Trial mil jaata hai; ise pakadna mushkil hai | 🟡 | 🟢 |
| B7 🆕 | Page par trial dikha, par customer trial ka haqdaar nahi | Checkout ruk jaata hai; bina bataye paisa nahi katta | ✅ | |

## 3. Monthly payment aur payment fail

| ID | Situation | Kya hota hai / kya hona chahiye | Status | Kab |
|---|---|---|---|---|
| C1 | Har mahine automatic payment | PayPal kaatta hai, webhook se hamare database mein date badalti hai | 🔵 | 🔴 |
| C2 🆕 | Card fail, PayPal dobara try kar raha hai | Billing page par laal message: kya hua, PayPal kab dobara try karega, card kahan badle | 🔵 | 🔴 |
| C3 🆕 | Card fail hone par "paid until" date | Aage nahi badhti; sirf asli payment se badhti hai | 🔵 | 🔴 |
| C4 🆕 | Baar-baar fail, PayPal ne subscription pause kar di | Message ke saath "Pay $97 now" button. Payment hote hi subscription phir chalu | 🔵 | 🔴 |
| C5 🆕 | Paused customer wapas aana chahe | Naya signup nahi chahiye, Billing page se hi payment karke chalu kar sakta hai | 🔵 | 🔴 |
| C6 | Customer card badalna chahe | "Update payment method" PayPal par le jaata hai | 🔵 | 🟠 |
| C7 | Receipt | PayPal bhejta hai. Hamari taraf se koi email nahi | 🟡 | 🟢 |
| C8 🆕 | Payment fail ke baad dashboard kab tak khula | Pehle paisa de chuka ho to 10 din aur. Trial ke baad pehla hi payment fail ho to turant band | ✅ | |
| C9 🆕 | "Pay now" dabaya par kuch baaki nahi, ya subscription kisi aur ki | Kuch nahi katta, refuse | ✅ | |
| C10 🆕 | Payment fail hone par customer ko email | Nahi jaata; message sirf Billing page par dikhta hai | ❌ | 🟠 |

## 4. Cancel, dobara subscribe, plan change

| ID | Situation | Kya hota hai / kya hona chahiye | Status | Kab |
|---|---|---|---|---|
| D1 | Dashboard se cancel | Aage payment band, paid date tak access | 🔵 | 🔴 |
| D2 | Plan cancel kiya aur add-ons bhi the | Add-ons bhi cancel | ✅ | |
| D3 | Cancel button do baar, ya pehle se cancelled | Error nahi aata | ✅ | |
| D4 | Doosre ki subscription cancel karne ki koshish | Refuse | ✅ | |
| D5 | PayPal ki website se cancel kiya | Webhook se status badalta hai; webhook na aaye to daily sync se | 🔵 | 🔴 |
| D6 🆕 | Paid ya trial time khatam | Dashboard band, sirf Billing page khulta hai | ✅ | |
| D7 | Cancel ke baad "Restart plan" | Poora signup aur onboarding dobara karna padta hai. Paid din bache hon tab bhi naya payment turant katega | 🟡 | 🟠 |
| D8 | Restart ke baad purane plan ki payment history | Sirf naya plan dikhta hai; purane ka refund bhi nahi maang sakta | 🟡 | 🟠 |
| D9 | Grow se Scale ya ulta | Billing page se. PayPal par approve karna padta hai, naya price agli payment se. **Asli PayPal par approve karke test karna baaki hai** | 🔵 | 🔴 |
| D10 🆕 | Trial wale plan se switch: kya PayPal naye 7 free din de deta hai? | Pata nahi. D9 ke saath check karna hai | 🔵 | 🔴 |
| D11 🆕 | Doosra Instagram account add karna | Apna plan, turant charge, trial nahi. Asli PayPal checkout banta hai; asli buyer se payment karna baaki hai | 🔵 | 🔴 |
| D12 🆕 | Account add karte waqt payment ke baad browser band | Webhook account jod deta hai aur setup khula rehta hai | ✅ | |
| D13 🆕 | Ek account cancel, doosra chalu | Sirf wahi account band hota hai. Restart ke liye support ko email, kyunki signup us email ko mana karta hai | 🟡 | 🟠 |

## 5. Refund

| ID | Situation | Kya hota hai / kya hona chahiye | Status | Kab |
|---|---|---|---|---|
| E1 | Cancel ke baad reason ke saath refund request | Save hoti hai, paisa nahi jaata | ✅ | |
| E2 | Admin ne approve kiya | PayPal se poora paisa wapas | 🔵 | 🔴 |
| E3 | Admin ne reject kiya | Note zaroori, customer ko dikhta hai | ✅ | |
| E4 | Do admin ne ek saath approve kiya | Refund ek hi baar | ✅ | |
| E5 | PayPal ne jawab nahi diya | "In progress" rehta hai, dobara approve karne se poora hota hai | ✅ | |
| E6 | PayPal ne mana kiya (jaise bahut purana payment) | Admin ko wajah dikhti hai | ✅ | |
| E7 | Trial mein cancel, koi payment nahi | Refund button nahi dikhta | ✅ | |
| E8 | Normal customer admin page khole | 404 | ✅ | |
| E9 🆕 | Refund ke baad access | Turant band. Refund page aur request form par pehle se likha hai | 🔵 | 🔴 |
| E10 | Nayi request par admin ko, aur faisle par customer ko email | Nahi jaata | ❌ | 🟠 |
| E11 | Aadha refund (partial) | Nahi hai, sirf poora. PayPal website se ho sakta hai | ❌ | 🟢 |
| E12 | Customer ne PayPal ya bank mein dispute khola | Hume pata nahi chalta, sirf PayPal ke email se | ❌ | 🟠 |
| E13 🆕 | Refund hamare admin page ki jagah PayPal ki website se kiya | Paisa wapas jaata hai, par access band nahi hota. Isliye refund admin page se hi karo | 🟡 | 🟠 |
| E14 🆕 | Website par "automatic refund" ka vaada | Text badal diya: "request karo, team review karegi" | ✅ | |

## 6. Webhook aur daily sync

| ID | Situation | Kya hota hai / kya hona chahiye | Status | Kab |
|---|---|---|---|---|
| F1 | PayPal mein webhook register karna | Sandbox mein ho gaya (ngrok), asli events aa rahe hain. Live ke liye alag se karna hai (H6) | 🟡 | 🔴 |
| F2 | Nakli webhook | Refuse, kuch save nahi hota | ✅ | |
| F3 | Same webhook do baar aaya | Ek hi baar process | ✅ | |
| F4 | Webhook galat order mein aaye | Har baar PayPal se taaza status lete hain | 🔵 | 🔴 |
| F5 | Hamara server down tha | PayPal dobara bhejta hai, daily sync bhi pakadta hai | 🔵 | 🔴 |
| F6 | 3 din purana adhoora checkout | Daily sync band kar deta hai | ✅ | |
| F7 | Daily sync ya webhook lagataar fail | Sirf server log mein aata hai, kisi ko alert nahi | ❌ | 🟠 |
| F8 🆕 | Payment "Pending" mein atka (PayPal ka `PAYMENT_REVIEW`) | "Payment under review" dikhta hai, plan chalta rehta hai, refund button nahi aata. Complete hone par "Paid" | 🔵 | 🟠 |
| F9 🆕 | Review wali payment fail ho gayi (`DENIED`) | "Payment failed" dikhta hai, refund button nahi. PayPal subscription ko active hi rakhe to access chalta rehta hai; asli PayPal se dekhna baaki | 🔵 | 🟠 |
| F10 🆕 | Review ke dauraan customer ne cancel kiya | Cancel save, access turant band. Payment baad mein aa jaaye to request khud admin ki list mein aati hai. Approve = refund, reject = us mahine ka access wapas | 🔵 | 🔴 |

## 7. Login, security aur access

| ID | Situation | Kya hota hai / kya hona chahiye | Status | Kab |
|---|---|---|---|---|
| G1 | Payment ke bina account banane ki koshish | Refuse | ✅ | |
| G2 🆕 | Customer apni `signup_id` badal de | Koi asar nahi. Doosre ki billing na dikhti hai, na cancel, refund ya pay ho sakti hai | ✅ | |
| G3 | Password bhool gaya | Login page par link hai, par page bana nahi. **Tumne skip kiya** | ⏭️ | |
| G4 | Billing tables browser se padhne ki koshish | Kuch nahi milta | ✅ | |
| G5 | Admin ka role hataya | Refund karna turant band | ✅ | |
| G6 | Admin user banana | SQL se banana hai (PAYMENTS.md, section 7) | ❌ | 🔴 |
| G7 | Admin saare customers aur subscriptions dekhe | Sirf refund page hai; baaki PayPal ya Supabase mein | ❌ | 🟢 |
| G8 🆕 | Koi **admin ke email** se signup karke uska password badalna chahe | Refuse; admin ka password wahi rehta hai | ✅ | |

## 8. Live jaane se pehle

| ID | Kaam | Kaun | Status | Kab |
|---|---|---|---|---|
| H1 | Naye PayPal account ki keys `.env.local` mein | Tum | ❌ | 🔴 |
| H2 🆕 | Us account mein **4 plans**: $97 aur $147, dono trial ke saath aur bina trial | Claude | ❌ | 🔴 |
| H3 | Sandbox buyer se poora test: subscribe, account, billing, cancel, refund | Tum | ❌ | 🔴 |
| H4 | Terms page: "signup par hi payment" wala text badalna | Text tum, code Claude | ❌ | 🔴 |
| H5 | Live database alag banana, saari migrations chalana | Dono | ❌ | 🔴 |
| H6 | Live PayPal keys, plans, webhook | Dono | ❌ | 🔴 |
| H7 | Hosting par `PAYPAL_WEBHOOK_ID`, `CRON_SECRET` aur baaki variables | Tum | ❌ | 🔴 |
| H8 | Chat mein aa chuki keys aur database password badalna | Tum | ❌ | 🔴 |
| H9 | Ek asli payment, cancel aur refund | Tum | ❌ | 🔴 |
| H10 | Error alert (jaise Sentry) aur error page | Claude | ❌ | 🟠 |
| H11 | Purana unused one-time PayPal code hatana. Stripe code rahega | Claude | ❌ | 🟢 |

Upsell aur add-on ke steps website par abhi off hain, isliye unhe is list mein nahi gina.

## 9. Aage kis order mein

1. **Code, 🔴:** A12 (galat price se bachav), A7 (doosre device se login; email service chahiye)
2. **Sandbox test, 🔴:** G6, H1, H2, H3, phir webhook (F1) aur saare 🔵
3. **Dobara subscribe:** D7, D8
4. **Emails:** E10, C10, B5, A13
5. **Baaki 🟠:** A14, A15, A16, E12, E13, F7, H10
6. **Live:** H4 se H9

## 10. Tumse ye chahiye

- [x] Refund approve hone par access turant band
- [x] Dobara aane wale ko trial nahi
- [ ] Emails kis service se bhejne hain? (A7, E10, C10, B5, A13)
- [ ] Terms page ka naya text (H4)
