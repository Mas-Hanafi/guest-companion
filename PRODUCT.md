# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Resort guests** in their room, on their own phone, after scanning the QR code stuck in the room. No account or login. Their job: request one service (cleaning, fresh linen, towels, extra bed, room service) quickly, then know whether someone is handling it. Ages and tech comfort vary, including older guests. Indonesian is the default; English is available.

**Housekeeping and F&B staff** (secondary users) receive requests in a Telegram group with Accept/Done buttons. The staff view lives in Telegram, not on this page.

**Managers** use a read-only admin page (built as a separate task).

## Product Purpose

Guest Companion gives every guest request a trail: when it came in, who accepted it, when it was finished. In the setting it comes from, requests reach staff through WhatsApp groups, often late, and nothing is recorded. Success for the guest: send in seconds, then watch the status move from Sent to Accepted to Done without calling the front desk.

## Positioning

A request form tied to a recorded staff workflow, rather than a room service menu or a hotel app. Guests see real status (accepted by a staff member, not just "sent"), and staff have 10 minutes before the bot sends a reminder.

## Operating Context

Guests scan the room QR code (unique per room) and land on `/r/<token>`. The request goes to the Telegram group of the right department. The property in this project is fictional ("Villa Senja", 24 rooms) because the repo is open source and public.

## Capabilities and Constraints

- Five request types: clean the room, change linen, extra towels (quantity 1-5), extra bed, room service (free-text note, required).
- Optional note of up to 200 characters for types other than room service.
- Statuses: Sent, Accepted, Done, or Failed to send. The page checks the status periodically (every 5 seconds).
- No food menu, prices, or payment in this version.
- The request id is stored on the guest's device (localStorage) so the status stays visible after a reload; there is no per-room request list.
- One open request per type per room; rate limiting is handled by the server and shown as a friendly message.
- Next.js 16 (App Router) and Tailwind v4 are already installed; no extra UI library unless truly needed.

## Brand Commitments

Property name "Villa Senja" (fictional). No binding logo, palette, photography, or brand voice yet.

## Evidence on Hand

No real property photos, testimonials, or logo. Do not create testimonials, claims, or photos that look real.

## Product Principles

1. One task per screen: choose, send, see the status.
2. Honest status: show only what actually happened on the staff side.
3. Fail politely: every failure explains what the guest can do next (try again or contact the front desk).
4. No friction: no login, no install, no tutorial.

## Accessibility & Inclusion

Target WCAG AA with an emphasis on large, easy-to-read text for older guests: high contrast, large touch targets, status that does not rely on color alone, and reduced motion when the user asks for it (`prefers-reduced-motion`). Both languages (Indonesian, English) must carry equivalent content.
