---
version: 1
slug: "src-app-r-token-page-tsx"
primary_target: "src/app/r/[token]/page.tsx"
related_targets: []
---

# Guest request page (/r/[token])

Mode: Operate. Surface: the guest page on a phone after scanning the room QR code. Task: pick one service, send it, see the status. Users include older guests; Indonesian by default, EN available. Two states: the request list and the status tracker. Extra: a generic "invalid QR" page.

Visual direction SET BY THE USER (replacing Tenun Senja): "make it look premium, we can use a glass theme". Structure, content, and behavior stay; only the visual world is replaced.

## Direction contract

THESIS: Kaca Senja (dusk glass). Every layer of the interface is frosted glass over a dusk sky, and status is light rising to fill a glass tube. Rejects the category's default arrangement (a flat list of white cards with one blue button) and rejects glass as decoration: glass is used in exactly three places (the top bar, the service list sheet, the tracker tube).

OWN-WORLD: A dusk sky behind glass. A fixed, layered radial background: a gold sun #F0B93A top right, a mengkudu red glow #B53A26 on the left, indigo #2C3C93 at the base, over night indigo #0B1030. Glass: frosted sheets with 22px blur and 160% saturation, a semi-opaque indigo fill (alpha 0.55 for bars, 0.72 for sheets holding text), a white border at alpha 0.18, a 1px inset top highlight, and a soft offset shadow (0 10px 30px). Light mode: "pagi" (morning), white glass at alpha 0.62/0.78 over a pale dawn sky. Text is cotton #F4F2EA (dark) or indigo #0E1433 (light). Gold #F0C14B for icons and the primary button (dark); indigo for the primary button (light). Type: Bricolage Grotesque for headings and service names, Atkinson Hyperlegible Next for body text. A thin 8px songket weave band as a gold thread at the bottom of the top bar: the only remnant of the old identity. Fallback: without backdrop-filter support, or with prefers-reduced-transparency, glass becomes a solid surface.

STORY: The guest feels this property is cared for: a large room under a dusk sky, one glass sheet holding five services. They trust that the request is recorded because the status tube lights up in order and uses fixed marks, not color alone. They act: tap a row, fill it in if needed, Send, and watch the tube fill up to Done.

FIRST VIEWPORT: 375x700. A floating glass bar at the top (64px tall, 12px margin): "Villa Senja" on the left, a 48px EN/ID language pill on the right, an 8px songket band at the bottom of the bar. Directly on the sky with no panel: "Kamar 101" (Room 101) at 40px and the heading "Butuh apa?" (What do you need?) at 32px. Below that, one large full-width glass sheet with five service rows (at least 84px each), separated by fine white lines at alpha 0.12: a 32px gold icon, a 22px bold name, an 18px hint. No department pills: that is staff vocabulary and does not help the guest decide (finish review result). The primary button (Send) is 56px and full width, inside the form panel that opens within the sheet.

FORM: Pinned by the user in these words: "buat tampilannya premium kami bisa gunakan glass theme" (make it look premium, we can use a glass theme). seed: none (pinned)

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Open decisions

- No property photos; the dusk sky is drawn with CSS (radial gradients), with no raster.
- If glass hurts legibility on some devices, text contrast wins over the effect.
