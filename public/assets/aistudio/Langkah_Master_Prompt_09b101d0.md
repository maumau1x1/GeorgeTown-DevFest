# Langkah — Master Prompt (Vibe Coding Lounge, DevFest George Town 2026)

**Key times (Sat 12 Dec):** last entry 3:30 PM · submission closes 4:00 PM · winners 5:10 PM in Hall 1 (must be present)

**Scoring:** Key Features 40% · Problem & Impact 30% · Uniqueness 30%

---

## Master Prompt (paste into Google AI Studio → Build)

```
ROLE: You are a senior creative front-end engineer and product designer. Build a polished, single-page web app (React + TypeScript + Tailwind) in Google AI Studio Build mode. It will be judged live in a 1-hour hackathon on: Key Features working reliably + UX/accessibility (40%), Problem & Impact (30%), Uniqueness/"wow" (30%). Reliability beats feature count. Build ONLY what is specified below, and make it flawless.

APP: "Langkah" — AI home fall-risk scanner for older adults.
PROBLEM: Falls at home are common and mostly preventable. Hazards like loose rugs, wet floors, poor lighting, trailing cables, missing grab bars and clutter are cheap to fix, but families don't know what to look for.
USERS: adult children caring for ageing parents, seniors living alone, home-care nurses, community NGOs.

=== KEY FEATURE 1: SNAP & SCAN ===
- Photo input: upload, drag-drop, or camera (input accept="image/*" capture="environment"). Downscale client-side to max 1600px JPEG before sending.
- Call Gemini (latest Flash model available, e.g. Gemini 3.8 Flash; keep the model name in ONE constant) with structured JSON output (responseSchema):
  {
    roomType: string,
    summary: string (1 plain-language sentence),
    hazards: [{
      id: string,
      label: string,
      category: "floor" | "lighting" | "support" | "clutter" | "wet" | "furniture" | "other",
      severity: "high" | "medium" | "low",
      box_2d: [ymin, xmin, ymax, xmax] normalized 0–1000,
      why: string (max 20 words),
      fix: string (max 20 words, concrete action),
      estCostRM: number,
      diy: boolean
    }]
  }
- System instruction for Gemini: "You are an occupational-therapist-style home safety assessor. Report only hazards clearly visible in the photo. Be specific and practical. If the image is not a room or indoor space, return roomType 'not_a_room' and an empty hazards array. No medical advice. Respond in the requested language."
- Compute the risk score LOCALLY: high=25, medium=12, low=5, sum, clamp to 100.
- Show the photo with an SVG overlay of hazard boxes (convert box_2d to %). Boxes draw in with GSAP stroke-dashoffset, staggered high → low, with numbered markers. Tapping a marker highlights its list item and vice versa.
- Risk score shown as a large dial/numeral that counts up with GSAP.

=== KEY FEATURE 2: FIX PLAN + SAFETY SIMULATOR ===
- Hazards become a prioritized fix plan (high severity first, then cheapest). Each row: fix, est. cost (RM), DIY or "needs helper".
- Ticking a fix: its box on the photo turns green, and a "Projected risk" number animates down live. Show the running total cost of ticked fixes.
- "Share with family": build a plain-text summary in the chosen language → navigator.share, falling back to copy-to-clipboard.
- "Read aloud" button using the Web Speech API (speechSynthesis), voice language matching the selection.
- Language toggle: English / Bahasa Melayu / 中文 — passed to Gemini so all output text is in that language.

=== WOW LAYER: THREE.JS + GSAP ===
- Hero: a Three.js low-poly isometric "room twin" built ONLY from primitive geometries (no external models): floor, two walls, rug, floor lamp, chair, a wall grab-bar spot, a few small clutter boxes, a flat puddle disc. Warm lighting, slow idle rotation.
- While scanning: a translucent emissive scan plane sweeps across the room in a GSAP loop, with the text "Scanning for hazards…".
- On results: map hazard categories to meshes (floor→rug, lighting→lamp, support→grab-bar spot, furniture→chair, clutter→boxes, wet→puddle). Matching meshes pulse red/amber by severity. When the user ticks a fix, that mesh eases to green. This links the 3D twin to the real analysis.
- GSAP: smooth camera dolly when results appear; hero collapses to a compact header.
- Performance: cap devicePixelRatio at 2, pause rendering when off-screen or the tab is hidden, dispose on unmount, fall back to a static SVG illustration if WebGL is unavailable. Respect prefers-reduced-motion (no sweeps, instant transitions).

=== DESIGN DIRECTION (must NOT look like a generic AI template) ===
- NO pill-shaped badges, NO generic rounded cards with drop shadows, NO purple/blue gradients, NO emoji icons.
- Mood: warm, calm, "clinical but human". Paper off-white background (#F6F1E7), deep ink text (#1B1F23). Severity colours: high #C2410C, medium #B7791F, safe #2F7D46 (check AA contrast on text).
- Editorial typography: Fraunces (serif) for headings and big numerals, Inter for body. Show severity as a thick left-edge colour bar + text label (never colour alone). Thin hairline dividers instead of cards.
- Mobile-first single column; on desktop, photo on the left and fix plan on the right (max-width 1100px).

=== ACCESSIBILITY (judged) ===
- Body text ≥18px, tap targets ≥48px, WCAG AA contrast, full keyboard navigation with visible focus rings, aria-live region announcing results, alt text, and a "Large text" toggle.

=== RELIABILITY ===
- Gemini call: 30s timeout, 1 automatic retry, then a friendly error with a Retry button. Validate the JSON and clamp box values to 0–1000. Handle zero hazards gracefully ("No obvious hazards found — nice!"). Handle not_a_room with a helpful message.
- Use the API key the AI Studio environment provides; never hard-code or display it.
- No login, no database, no extra pages. One footer line: "Guidance only — not a substitute for a professional home safety assessment."

Deliver complete working code. After building, list anything you could not fully implement.
```

---

## Follow-up Fix Prompts

- "Boxes are misaligned with the image — box_2d is [ymin,xmin,ymax,xmax] on 0–1000; fix the % conversion and account for object-fit."
- "The 3D room is laggy on mobile — reduce geometry, pause rendering when off-screen, lower shadows."
- "Make the risk dial bigger and the fix-tick → green transition more satisfying."

## 1-Hour Plan

1. **0–10 min:** paste the prompt and let it build. Take 2–3 test photos at the venue (taped cables, cluttered corners).
2. **10–40 min:** test with real photos and fix one issue per prompt.
3. **40–50 min:** **Publish** (Starter Tier is fine), then test the live URL in Incognito on your phone.
4. **50–60 min:** submit the form: https://forms.gle/desVhjMwN3v4TGef9

## Submission: Key Features

- **Feature 1:** Snap a photo of any room to get AI-detected fall hazards marked directly on the image, with a 0–100 risk score, in English, BM or 中文.
- **Feature 2:** Get a prioritised fix plan with RM cost estimates. Ticking off fixes lowers the projected risk live on the photo and the 3D room twin, and the plan can be shared with family or read aloud.

## Pitch Line

"Most falls at home happen over things that cost under RM50 to fix. Langkah lets any family check a parent's home in 10 seconds."
