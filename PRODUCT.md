# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js 16.2 (App Router) + React 19.2 + Tailwind CSS v4. This is the production app: marketing pages, signup, onboarding, payment and the customer dashboard (`app/dashboard`). The public marketing pages are being redesigned separately in `Desktop/ignited-redesign` ("Market Day" world); the dashboard is not bound to that look.

## Users

Two audiences, weighted equally (confirmed):
- **Small business owners**: local businesses, service providers and product brands who want customers from Instagram (salons, realtors, cafés, pool builders, e-bike brands).
- **Creators and coaches**: photographers, musicians, artists, fitness coaches, authors, yoga teachers, skincare professionals who want a bigger audience of people who care about their work.

They arrive unsure whether "Instagram growth" services are safe or real, often burned before, short on time, and wary of bots.

## Product Purpose

Ignited Social gives each client a dedicated human Brand Manager who handles daily outreach on Instagram (following and liking relevant accounts so the right people discover the profile), gives tailored content advice, and on the Scale plan reviews the offer and follower-to-customer journey. Success: steady organic followers who fit the client's niche, and a clearer path from follower to customer.

## Positioning

A named person, not a tool or a bot. The Brand Manager targets by niche, location, language, gender and the accounts the ideal audience already follows, and pairs that with content advice specific to the client's own posts. Every case study names the manager and shows month-by-month numbers.

## Capabilities and Constraints

- Plans: **Grow $97/month** (Brand Manager, daily outreach, core targeting, tailored content plan; est. 150–500+ followers/month). **Scale $147/month** (Senior Brand Manager, accelerated higher-volume outreach, advanced targeting, content plan + weekly reviews, offer/landing page/funnel review; est. 250–800+ followers/month).
- 7-day free trial. Billed monthly, cancel anytime. Refund promise: cancel and the most recent payment is refunded automatically, first paid month and every month after.
- Outreach begins within 24–48 hours of setup (Monday if joining at the weekend); first new followers usually within 2–3 days of outreach starting.
- The client keeps creating and publishing; Ignited never reads or replies to DMs, never edits the profile without approval, never buys followers.
- Setup takes about ten minutes.
- Routes in production: `/signup?plan=grow`, `/signup?plan=scale`, `/dashboard/login`, `/Legal&Trust/{Privacy,Terms,Refund}`, `mailto:hello@ignited.social`.
- Not affiliated with or endorsed by Meta or Instagram.
- Terminology: always "Brand Manager" (never "growth manager").

## Brand Commitments

- Name: Ignited Social. Logo (inline SVG "Ig" in a circle + "nited social") must be kept; its colours are open (user: "logo only").
- Colours, fonts, layout are free to change (confirmed).
- Voice: plain, honest, specific, a little warm; no hype.

## Evidence on Hand

Confirmed real by the user:
- 20,000+ accounts managed since 2019 (team behind Ignited); 1,100+ active brands and creators; 25M+ followers grown; 110+ countries served; 90% month-over-month retention.
- 113 case studies with per-month follower data, named managers, quotes (source: `sts/app/case-studies/data.ts`).
- 20 before/after profile screenshots (1179×351) + avatars (`sts/public/audiences/journey-v2/results/`).
- Customer quotes with names and dates (Home "Record" tabs, testimonials).
- Brand Manager photos (Rahul, Sushmita, Tulsi, Immanuel, Aditi, Srishti; 1122×1402).
- Hero video (ImageKit) of a Brand Manager talking.
Absences: no Brand Manager bios, no photo for "Shama", most case studies (101/113) have no client photo. Do not invent logos, press, or new testimonials.

## Product Principles

1. Show the person doing the work, not a dashboard pretending to be one.
2. Every number has a name and a date next to it.
3. Say what we do and what the client still does.
4. Safety and control are stated plainly, never hidden in fine print.
