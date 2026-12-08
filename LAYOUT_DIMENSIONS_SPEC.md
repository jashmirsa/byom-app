# BYOM DJ Prep - Layout Dimensions & Specifications

## Screen Layout Breakdown

```
Full Screen = h-screen (100vh)
├─ Container: h-screen w-full overflow-hidden flex flex-col

TIER 1: HEADER (36px fixed)
├─ Height: 36px (h-9)
├─ CSS: flex-shrink-0 h-9 bg-zinc-900/80 border-b border-zinc-800
├─ Contents:
│  ├─ Left: Logo (60px) + Mode Tabs (140px) = 200px
│  ├─ Right: Import (70px) + Status (80px) + Admin (28px) + Settings (28px) = 206px
│  └─ Padding: 3px horizontal (px-3)
├─ Background: bg-zinc-900/80
└─ Border: border-b border-zinc-800

TIER 2: WAVEFORMS (24% = ~172px on 720px height)
├─ Height: 24% of remaining (flex basis calculation)
├─ CSS: flex-shrink-0 h-[24%] border-b border-zinc-800 bg-zinc-900/40
├─ Layout: flex flex-col
├─ Deck 1 Waveform (50% of 172px ≈ 86px)
│  ├─ Header strip: 20px (time, bar countdown, zoom badge)
│  ├─ Canvas: 66px (responsive height)
│  ├─ Left Zoom Rail: 48px width
│  └─ Padding: 2px (py-0.5)
├─ Deck 2 Waveform (50% of 172px ≈ 86px)
│  └─ Same structure as Deck 1
├─ Shared Elements:
│  ├─ Vertical Center Playhead: 2px white line
│  ├─ Beat Grid: Thin gray lines at bar intervals
│  ├─ Hot Cue Flags: Colored markers (future implementation)
│  └─ Zoom Rail (12px width):
│     ├─ + Zoom button (6×6)
│     ├─ Zoom display (1.5x)
│     ├─ - Zoom button (6×6)
│     ├─ Spacer
│     └─ Lock toggle (6×6)
└─ Border: border-b border-zinc-800

TIER 3: DECKS + MIXER (28% = ~201px on 720px height)
├─ Height: 28% of remaining
├─ CSS: flex-shrink-0 h-[28%] border-b border-zinc-800 bg-zinc-900/20 flex
├─ Layout: flex (3 equal sections)
├─ Deck 1 (flex-1 ≈ 65% of width)
│  ├─ Background: bg-zinc-900/30
│  ├─ Border: border border-zinc-800 rounded-sm
│  ├─ Sections:
│  │  ├─ Header Strip: 64px (deck badge, track info, BPM, SYNC)
│  │  ├─ Mini Waveform: 24px (small overview strip)
│  │  └─ Control Strip: remaining (flex-1)
│  │     ├─ Left: 80px (2×4 hot cue grid)
│  │     ├─ Center: 180px (loop bar + CUE + PLAY + jog wheel)
│  │     └─ Right: 64px (pitch slider + master tempo)
│  └─ Padding: 2px (px-1 py-0.5)
├─ Mixer (110px width)
│  ├─ Background: bg-zinc-900/30
│  ├─ Border: border-l border-r border-zinc-800
│  ├─ Controls (vertical stack):
│  │  ├─ Crossfader label: 20px
│  │  ├─ Crossfader slider: 20px
│  │  ├─ Crossfader readout: 16px
│  │  ├─ Master label: 20px
│  │  ├─ Master fader: 48px (vertical)
│  │  └─ Master readout: 16px
│  └─ Padding: 2px (px-1)
└─ Deck 2 (flex-1 ≈ 65% of width)
   └─ Mirror of Deck 1

TIER 4: TRACK BROWSER (48% = ~345px on 720px height)
├─ Height: remaining (flex-1 = 48%)
├─ CSS: flex-1 flex gap-0 overflow-hidden
├─ Layout: flex (2 sections)
├─ Crates Sidebar (220px width)
│  ├─ Background: bg-zinc-900/30
│  ├─ Border: border-r border-zinc-800
│  ├─ Sections:
│  │  ├─ Header: 48px (title + new crate button)
│  │  ├─ Playlists tree: remaining (flex-1, overflow-y-auto)
│  │  └─ Drop Zone: 80px (dashed border drop target)
│  └─ Padding: 3px (px-3 py-2)
└─ Track List (flex-1)
   ├─ Background: bg-zinc-900/10
   ├─ Border: border-l border-zinc-800
   ├─ Sections:
   │  ├─ Toolbar: 48px (title, add files, edit, search)
   │  ├─ Search Bar: 40px (search input)
   │  └─ Table Body: remaining (flex-1, overflow-y-auto)
   │     ├─ Row Height: 32px (h-8)
   │     ├─ Columns:
   │     │  ├─ # (20px) - track number
   │     │  ├─ Preview (120px) - mini canvas waveform
   │     │  ├─ BPM (64px) - tabular numeric
   │     │  ├─ Title (flex-1) - main text, truncate
   │     │  ├─ Time (64px) - duration MM:SS
   │     │  └─ Load (80px) - two buttons (1, 2)
   │     └─ Row Spacing: divide-y divide-zinc-800/50 (0.5px line)
   └─ Padding: 3px (px-3 py-2)

MODAL OVERLAY: Track Editor (slide-over)
├─ Fixed position: fixed inset-0 z-50
├─ Background: bg-black/50 backdrop-blur-sm
├─ Modal Container:
│  ├─ Position: Centered box
│  ├─ Dimensions: w-11/12 max-w-6xl max-h-96
│  ├─ Background: bg-zinc-900/95
│  ├─ Border: border border-zinc-800
│  ├─ Sections:
│  │  ├─ Header: 48px (track info, close button)
│  │  ├─ Tabs: 36px (Edit Markers / Slices)
│  │  └─ Content: remaining (overflow-y-auto)
│  │     ├─ Marker Form: ~100px
│  │     ├─ Marker List: ~200px (scrollable)
│  │     └─ Slice Controls: ~80px
│  └─ Padding: 16px (p-4)
└─ z-index: 50 (above main workspace)
```

---

## Component Width Breakdown (1920px desktop)

```
HEADER (36px height)
├─ Logo: 60px
├─ Separator: 8px
├─ Mode Tabs: 140px (3 × 45px + gaps)
├─ Spacer: flex
├─ + IMPORT: 70px
├─ PLUGIN ACTIVE: 80px
├─ Admin Button: 28px
├─ Settings Button: 28px
└─ Total: 1920px ✓

WAVEFORMS (1920px width)
├─ Left Zoom Rail: 48px
├─ Deck 1 Waveform: (1920 - 48) / 2 ≈ 936px
├─ Deck 2 Waveform: (1920 - 48) / 2 ≈ 936px
└─ Total: 1920px ✓

DECKS + MIXER (1920px width)
├─ Deck 1: (1920 - 110) × 0.5 ≈ 905px
│  ├─ Header: 905px
│  ├─ Mini Waveform: 905px
│  └─ Controls: 905px
│     ├─ Hot Cues: 80px
│     ├─ Loop/Cue/Play/Jog: 735px
│     └─ Pitch/MT: 90px
├─ Mixer: 110px
├─ Deck 2: (1920 - 110) × 0.5 ≈ 905px
└─ Total: 1920px ✓

TRACK BROWSER (1920px width)
├─ Crates Sidebar: 220px
├─ Track List: 1700px
│  ├─ Toolbar: 1700px
│  ├─ Search: 1700px
│  └─ Table Body: 1700px
│     ├─ # : 20px
│     ├─ Preview: 120px
│     ├─ BPM: 64px
│     ├─ Title: ~1300px
│     ├─ Time: 64px
│     └─ Load: 80px
└─ Total: 1920px ✓
```

---

## Height Breakdown (1080px desktop)

```
Full Screen: 1080px

Header: 36px (3.3%)
├─ Remaining: 1044px

Waveforms: 24% = 1044 × 0.24 = 250px
├─ Deck 1: 125px
├─ Deck 2: 125px
├─ Remaining: 794px

Decks: 28% = 1044 × 0.28 = 292px
├─ Deck 1: 292px
├─ Mixer: 292px
├─ Deck 2: 292px
├─ Remaining: 502px

Browser: 48% = 1044 × 0.48 = 501px
├─ Toolbar: 48px
├─ Search: 40px
├─ Table Body: 413px ÷ 32px per row = 12 rows visible + scroll
└─ Total: 501px

Final: 36 + 250 + 292 + 501 = 1079px ✓ (1px rounding)
```

---

## Font Sizes & Line Heights

| Element | Size | Weight | Font | Line-Height |
|---------|------|--------|------|-------------|
| **Logo** | 14px | bold | Unbounded | 1.2 |
| **Mode Tab** | 12px | semibold | sans | 1.1 |
| **Header Label** | 11px | semibold | sans | 1.1 |
| **Deck Identifier** | 14px | bold | Unbounded | 1 |
| **BPM Display** | 11px | semibold | mono | 1 (tabular-nums) |
| **Hot Cue Label** | 11px | bold | mono | 1 |
| **Bar Countdown** | 11px | semibold | mono | 1 |
| **Track Title** | 12px | normal | mono | 1.3 |
| **Search Input** | 12px | normal | sans | 1.2 |
| **Table Row Text** | 11px | normal | mono | 1.2 |
| **Time Readout** | 11px | normal | mono | 1 (tabular-nums) |

---

## Color Specifications

### Primary Palette
- **Canvas:** #09090B (bg-zinc-950)
- **Bezel/Panel:** #111216 (bg-zinc-900)
- **Elevated Strip:** #171920 (bg-zinc-900/60)
- **Hairline Divider:** #22252E (border-zinc-800)

### Accent Colors
- **Deck 1 Active Ring:** Cyan #06B6D4 (border-cyan-500 bg-cyan-500/5)
- **Deck 2 Active Ring:** Amber #F59E0B (border-amber-500 bg-amber-500/5)
- **Play Button Ring:** Emerald #10B981 (border-green-500 bg-green-500/5)
- **CUE Button Ring:** Amber #F59E0B

### Waveform RGB Colors
- **Bass (Low Frequencies <500Hz):** #FF4D2D (Warm Red)
- **Mids (500Hz-5kHz):** #22C55E (Emerald Green)
- **Highs (>5kHz):** #38BDF8 (Cyan/Ice-Blue)

### Text Colors
- **Primary (Headers):** #FFFFFF (white)
- **Secondary (Labels):** #A1A1AA (zinc-400)
- **Tertiary (Meta):** #71717A (zinc-500)
- **Disabled:** #52525B (zinc-600)
- **Active:** Accent color (cyan/amber/green)

---

## Spacing & Padding

| Property | Value | Tailwind | Usage |
|----------|-------|----------|-------|
| **Header Padding** | 12px | px-3 | Left/right header content |
| **Header Gap** | 12px | gap-3 | Between header elements |
| **Deck Padding** | 8px | px-2 py-1.5 | Inside deck containers |
| **Deck Gap** | 8px | gap-2 | Between deck sections |
| **Mixer Padding** | 4px | px-1 | Inside mixer |
| **Sidebar Padding** | 12px | px-3 py-2 | Sidebar content |
| **Table Row Padding** | 8px | px-2 py-0.5 | Table cells |
| **Button Padding** | 6px × 8px | px-1.5 py-0.5 | Buttons |
| **Input Padding** | 8px × 12px | px-3 py-1.5 | Input fields |
| **Modal Padding** | 16px | p-4 | Modal content |

---

## Border Specifications

| Element | Thickness | Color | Radius | Style |
|---------|-----------|-------|--------|-------|
| **Tier Dividers** | 1px | border-zinc-800 | — | solid |
| **Component Borders** | 1px | border-zinc-800 | 0.125rem | solid |
| **Button Borders** | 1px | border-zinc-700/800 | 0.125rem | solid |
| **Active Button Borders** | 1px | border-cyan-500/amber | 0.125rem | solid |
| **Input Borders** | 1px | border-zinc-700 | 0.125rem | solid |
| **Hot Cue Borders** | 1px | Cue-specific color | 0.125rem | solid |
| **Jog Ring** | 2px | Deck color (cyan/amber) | 50% | solid |
| **Drop Zone Border** | 2px | border-zinc-700/dashed | 0.125rem | dashed |

---

## Z-Index Hierarchy

```
100 - Modal Close Button (hover effects)
50  - Track Editor Modal (dialog overlay)
40  - Admin Drawer (notification overlay)
30  - Tooltips (title attributes)
20  - Dropdown Menus (search results)
10  - Hover Highlights (deck ring effects)
1   - Main workspace (default stacking)
0   - Background
```

---

## Responsive Breakpoints

| Breakpoint | Width | Usage | Recommendation |
|-----------|-------|-------|---|
| **Mobile** | <640px | Not supported | Desktop workstation only |
| **Tablet** | 640-1024px | Limited | Use landscape orientation |
| **Desktop** | 1024-1440px | Minimum target | 1 row of track list visible |
| **Desktop Pro** | 1440-1920px | Recommended | 2-3 rows of track list visible |
| **4K Ultra** | >1920px | Optimal | Full 500+ track library experience |

**Note:** BYOM DJ Prep is designed for desktop workstations. Touch input and mobile layouts are not supported.

---

## Performance Optimization Targets

| Metric | Target | Current | Status |
|--------|--------|---------|--------|
| **Canvas Render** | <16ms (60fps) | TBD | Monitor after playback |
| **React Re-renders** | <100ms per update | Expected <50ms | Within target |
| **Waveform Gen** | <1s per file | Expected <500ms | Test with large files |
| **Track List Scroll** | Smooth 60fps | Expected smooth | Use virtualization for 500+) |
| **Memory Usage** | <200MB for 100 tracks | Expected <100MB | Monitor with profiler |

---

## Implementation Checklist

- [x] Layout tiers (36px + 24% + 28% + 48%)
- [x] Component widths (deck 1 & 2 equal, mixer 110px)
- [x] Color palette (matte carbon + accents)
- [x] Typography (font sizes, weights, monospace)
- [x] Spacing (padding, gaps, margins)
- [x] Borders (1px hairlines, rounded-sm)
- [ ] Canvas rendering verification (after playback)
- [ ] Responsive testing (1024px minimum)
- [ ] 4K display testing
- [ ] Touch interaction testing (not critical)

---

**Last Updated:** 2024-01-29  
**Status:** ✅ Specifications Complete
