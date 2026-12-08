# Holographic Member Card & Dashboard Animation - Visual Reference

## Page Layout

```
┌──────────────────────────────────────────────────────────────┐
│                        PAGE HEADER                            │
│            Overview > Home > "Your gigs at a glance"          │
└──────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│           HOLOGRAPHIC MEMBER CARD (mb-6, animate-fade-up-0)  │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │  [spinning ring] [avatar]  Welcome back, John ✓         │  │
│  │                            DJ • Los Angeles, CA         │  │
│  │                            Your talent card, bookings... │  │
│  │                                   [VERIFIED][DJ][→]      │  │
│  └─────────────────────────────────────────────────────────┘  │
│          Holographic shimmer • 3D tilt on hover               │
└──────────────────────────────────────────────────────────────┘

Grid Layout (md:grid-cols-6, gap-4):

┌────────────────────────────┬──────────────────┐
│   UPCOMING GIGS            │                  │
│  (md:col-span-4)           │  REVENUE         │
│  (animate-fade-up-100)     │  SNAPSHOT        │
│                            │  (animate-fade-  │
│  Row 1 (delay-50ms)        │   up-150)        │
│  ┌──────────────────────┐  │  ┌────────────┐  │
│  │ 4 DEC │ Event Name   │  │  │ Paid:      │  │
│  │ $50K  │ Venue · City │  │  │ R45,000 ↑  │  │
│  │ [✓]   │              │  │  │            │  │
│  └──────────────────────┘  │  │ [Chart]    │  │
│                            │  │ [Bars]     │  │
│  Row 2 (delay-100ms)       │  │            │  │
│  ┌──────────────────────┐  │  │ 73%        │  │
│  │ 6 DEC │ Another Gig  │  │  │ Collected  │  │
│  │ $35K  │ Another City │  │  └────────────┘  │
│  │ [⏳]   │              │  │                  │
│  └──────────────────────┘  │                  │
│                            │                  │
│  Row 3 (delay-150ms)       │                  │
│  ┌──────────────────────┐  │                  │
│  │ 8 DEC │ Third Event  │  │                  │
│  │ $28K  │ Another Venue│  │                  │
│  │ [⏳]   │              │  │                  │
│  └──────────────────────┘  │                  │
└────────────────────────────┴──────────────────┘

Stats Row (md:col-span-6, md:grid-cols-4, delay-200/250/300/350):
┌──────────────┬──────────────┬──────────────┬──────────────┐
│ Gigs/Month   │ Deposits     │ Next Gig     │ Venues       │
│ 12           │ R8,500       │ in 2 days    │ 8            │
│ (delay-200)  │ (delay-250)  │ (delay-300)  │ (delay-350)  │
└──────────────┴──────────────┴──────────────┴──────────────┘

Next 7 Days (md:col-span-6, delay-400):
┌──────────────────────────────────────────────────────────────┐
│ NEXT 7 DAYS                                                  │
│ ┌──────┬──────┬──────┬──────┬──────┬──────┬──────┐           │
│ │ MON  │ TUE  │ WED  │ THU  │ FRI  │ SAT  │ SUN  │           │
│ │ 1    │ 2    │ 3    │ 4    │ 5    │ 6    │ 7    │           │
│ │ [E1] │      │ [E2] │ [E3] │      │ [E4] │      │           │
│ └──────┴──────┴──────┴──────┴──────┴──────┴──────┘           │
│        (Today: Thu 4 - highlighted background)              │
└──────────────────────────────────────────────────────────────┘
```

## Holographic Card - Detailed View

```
╔══════════════════════════════════════════════════════════════╗
║                 HOLOGRAPHIC MEMBER CARD                       ║
║  ┌────────────────────────────────────────────────────────┐  ║
║  │                                                        │  ║
║  │  Animated Layers (from back to front):               │  ║
║  │  1. Dark obsidian glass (bg-zinc-950/80)              │  ║
║  │  2. Grid texture (repeating diagonal lines)           │  ║
║  │  3. Holographic foil (cyan/violet/emerald gradient)   │  ║
║  │  4. Cursor-following specular sheen (white radial)    │  ║
║  │  5. Animated iridescent sheen (diagonal animation)    │  ║
║  │  6. Content layer (z-10)                              │  ║
║  │                                                        │  ║
║  └────────────────────────────────────────────────────────┘  ║
║                                                               ║
║  Left Section:         Center Section:      Right Section:   ║
║  ┌─────────────┐       ┌────────────────┐   ┌────────────┐  ║
║  │   ⭯        │       │ Welcome back,  │   │ ┌────────┐ │  ║
║  │  / avatar \ │       │ John ✓         │   │ │VERIFIED│ │  ║
║  │ | with      |       │ DJ · LA, CA    │   │ └────────┘ │  ║
║  │ \ glow+ring/│       │ Your talent    │   │ ┌────────┐ │  ║
║  │  \‾‾‾‾‾‾‾/│       │ card, bookings │   │ │ DJ     │ │  ║
║  │   Rotating  │       │ & revenue live │   │ └────────┘ │  ║
║  │   Border    │       └────────────────┘   │            │  ║
║  │   (8s spin) │                            │  [→ Open] │  ║
║  └─────────────┘                            └────────────┘  ║
║                                                               ║
║  Border: 1px solid rgba(255,255,255,0.1)                     ║
║  Shadow: 0 20px 60px -20px rgba(0,0,0,0.6)                   ║
║          inset 0 1px 0 rgba(255,255,255,0.08)                ║
║                                                               ║
║  Watermark "B.Y.O.M" (opacity 5%) on right edge              ║
║                                                               ║
╚══════════════════════════════════════════════════════════════╝
```

## Hover State (3D Tilt)

```
                       Monitor View

    Without Hover                  With Hover (Cursor at top-left)
    
    ┌─────────────────┐           ╱─────────────────╲
    │                 │          ╱                   ╲  3D perspective
    │  Flat Card      │         │  Card tilts toward │  transform
    │  (perspective   │         │  cursor            │
    │   reset)        │         │  rotateX(+6deg)    │  Specular sheen
    │                 │         │  rotateY(-8deg)    │  follows cursor
    │                 │         │                    │
    └─────────────────┘          ╲────────────────────╱
```

## Animation Timeline

```
Page Load Sequence (Full Duration: ~700ms)

0ms    ├─ Holographic Card fades in (0-600ms) ——→ VISIBLE
       │  animation-delay-0
       │
100ms  ├─ Upcoming Gigs panel fades in (100-700ms) ——→ VISIBLE
       │  animation-delay-100
       │  ├─ Gig Row 1 fades in (100-650ms)
       │  ├─ Gig Row 2 fades in (150-700ms)
       │  └─ Gig Row 3 fades in (200-750ms)
       │
150ms  ├─ Revenue Snapshot fades in (150-750ms) ——→ VISIBLE
       │  animation-delay-150
       │  ├─ Count-up: Paid revenue (150-1050ms)
       │  ├─ Count-up: Predicted (150-1050ms)
       │  └─ Bar chart grows (150-800ms per bar with stagger)
       │
200ms  ├─ Stat Card 1 fades in (200-800ms) ——→ VISIBLE
       │  animation-delay-200
       │  animation-delay-250
       │  animation-delay-300
       │  animation-delay-350
       │
400ms  └─ Next 7 Days panel fades in (400-1000ms) ——→ VISIBLE
           animation-delay-400

∞ Continuous Animations:
  - Avatar ring: rotates 360° every 8s (spinSlow)
  - Foil shimmer: diagonal sweep 8s cycle (holographic-sheen)
  - Specular sheen: follows cursor position (real-time, no animation)
  - Status pulse: opacity oscillates 2s cycle (statusPulse)
```

## Color Scheme

```
BACKGROUND & STRUCTURE
  Obsidian Glass: #0D0E12 (bg-zinc-950/80)
  Border: rgba(255,255,255,0.1) (border-white/10)
  Glass Fill: rgba(255,255,255,0.03) (bg-white/[0.03])
  Hover Fill: rgba(255,255,255,0.05) (bg-white/[0.05])

HOLOGRAPHIC SHIMMER (Animated Gradient)
  Cyan:   rgba(6, 182, 212, 0.1)       (from-cyan-500)
  Violet: rgba(139, 92, 246, 0.05)     (from-violet-500)
  Emerald: rgba(16, 185, 129, 0.1)     (from-emerald-500)

INTERACTIVE ELEMENTS
  Verified Badge: #06B6D4 (cyan-400) ✓
  Confirmed Status: #10B981 (emerald-400) ✓ ⭯
  Pending Status: #F59E0B (amber-400) ⏳ ⭯
  Button: Border cyan-500/30, BG cyan-500/10, Text cyan-400

TEXT
  Headings: #FFFFFF (white)
  Primary: #E4E4E7 (zinc-200)
  Secondary: #A1A1AA (zinc-400)
  Tertiary: #71717A (zinc-500)
```

## Responsive Breakpoints

```
Mobile (< md)
  Card Padding: p-6
  Avatar Size: 24×24
  Greeting Font: text-2xl
  Layout: Stacked vertically
  Foil Width: Full width
  3D Tilt: DISABLED

Tablet/Desktop (md+)
  Card Padding: p-8
  Avatar Size: 28×28
  Greeting Font: text-3xl
  Layout: Horizontal flex
  Foil Width: Full width
  3D Tilt: ENABLED
  
Grid Columns:
  - Upcoming Gigs: 4 cols
  - Revenue Snapshot: 2 cols
  - Stats: 4 cols × 1 row
  - Next 7 Days: 6 cols × 1 row
```

## Interaction States

```
HOLOGRAPHIC CARD
  Default:  Flat, shimmer animates, watermark visible
  Hover:    3D tilt + sheen follows cursor (desktop only)
  Mobile:   No tilt, shimmer + pulse animations work normally
  Focus:    When "Open Card" button focused (keyboard nav)

GIG ROWS
  Default:  Light glass background, solid border
  Hover:    Cyan border highlight (cyan-500/30)
            Background lifts (white/[0.05])
            Transition: smooth 200ms
  Focus:    Similar to hover (keyboard nav)
  Pressed:  Link navigates (if implemented)

BUTTONS
  Default:  cyan-500/10 background, cyan-400 text
  Hover:    cyan-500/15 background, cyan-500/50 border
  Focus:    Outline visible (focus-visible)
  Active:   Link resolved (navigates to /overview/card-snapshot)

STATUS PILLS
  Confirmed: Emerald dot pulses (animate-status-pulse)
  Pending:   Amber dot pulses (animate-status-pulse)
  Verified:  Static cyan badge
  Active:    Pulsing emerald dot
```

## Font Sizes & Hierarchy

```
Page Header
  Title: Unbounded, text-2xl, font-semibold

Holographic Card
  Greeting: Unbounded, text-2xl md:text-3xl, font-bold
  Role/Location: text-sm, font-medium
  Status Line: text-sm, font-normal
  Badges: text-xs, font-semibold, tracking-wider

Upcoming Gigs Panel
  Title: text-sm, font-medium
  Gig Title: text-sm, font-medium
  Gig Subtitle: text-xs
  Date: text-lg, font-semibold
  Status: text-[10px]

Revenue Snapshot
  Title: text-sm, font-medium
  Amount: text-2xl, font-semibold
  Labels: text-xs, text-[10px], text-[11px]
  Tooltip: text-[11px]

Stats Cards
  Label: text-xs
  Value: text-lg, font-semibold

Next 7 Days
  Weekday: text-[10px]
  Date: text-base, font-semibold
  Item: text-[10px]
```

## Accessibility Features

```
MOTION
  ✓ Respects prefers-reduced-motion media query
  ✓ No animations run if accessibility setting enabled
  ✓ Static display is still readable and functional

KEYBOARD NAVIGATION
  ✓ Tab through interactive elements
  ✓ "Open Card" button is keyboard accessible
  ✓ Bar chart buttons are focusable
  ✓ Focus states visible (focus-visible outline)

SEMANTIC HTML
  ✓ <article> for card wrapper
  ✓ <h2> for greeting
  ✓ <button> for interactions
  ✓ <dl> <dt> <dd> for tooltip data

ARIA LABELS
  ✓ Bar chart buttons have descriptive aria-labels
  ✓ Currency toggle has role="group" aria-label
  ✓ Tooltip has role="tooltip"

COLOR CONTRAST
  ✓ White text on dark background (high contrast)
  ✓ Cyan accents meet WCAG AA standards
  ✓ Status indicators use color + icon/text (not color alone)
```

## Browser Paint & Performance

```
Layout Layers (Composited Independently)
  - Holographic card: transform-only (GPU accelerated)
  - 3D tilt: rotateX/rotateY (GPU accelerated)
  - Specular sheen: radial-gradient only (GPU accelerated)
  - Text & content: on main layer (normal paint)

Animation Properties
  ✓ transform: GPU accelerated (highest performance)
  ✓ opacity: GPU accelerated (high performance)
  ✓ background-position: GPU accelerated (high performance)
  ✓ height: Causes layout (avoid where possible - only bars)

Reflow Risk: LOW
  - Pointer tracking: CSS variables only (no reflow)
  - Fade in: opacity only (no reflow)
  - Tilt: transform only (no reflow)
  - Bar grow: height animation (intentional, contained)

Expected FPS: 60fps
  - Desktop: Smooth on all modern browsers
  - Mobile: Smooth on 90Hz+ displays
  - Touch: Disables tilt to reduce paint overhead
```

## Testing Scenarios

```
✓ Desktop Chrome (3D tilt + animations)
✓ Desktop Firefox (3D tilt + animations)
✓ Desktop Safari (3D tilt + animations)
✓ Mobile Safari (no tilt, animations OK)
✓ Mobile Chrome (no tilt, animations OK)
✓ Touch device (3D tilt disabled)
✓ Reduced motion enabled (all animations disabled)
✓ Keyboard navigation (focus states)
✓ Dark mode (default theme)
✓ Light mode (if implemented)
✓ Currency toggle (animation restarts)
✓ Verified user (badge shows)
✓ Unverified user (ACTIVE status shows)
```
