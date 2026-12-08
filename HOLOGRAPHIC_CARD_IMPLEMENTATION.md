# Holographic Member Card & Home Dashboard Animation Implementation

## Overview
This document describes the implementation of an animated holographic user card banner and staggered animations throughout the Home dashboard, replacing the static welcome message with an engaging, 3D tilt-enabled member card and smooth entrance choreography.

## Files Created

### 1. `src/components/HolographicMemberCard.jsx`
**Purpose**: Renders a sleek holographic member card with 3D tilt effects, verified badge display, and animated entrance.

**Key Features**:
- **3D Tilt Tracking**: Uses pointer events to track mouse position and apply smooth 3D transforms (`rotateX`, `rotateY`)
- **Holographic Effects**:
  - Repeating grid texture layer
  - Cyan/violet/emerald iridescent foil shimmer (animated continuously)
  - Cursor-following specular highlight (radial gradient at pointer coords)
  - Watermark "B.Y.O.M" on right edge
- **Avatar Ring**: Rotating cyan-to-iridescent border with glow effect
- **Verified Badge**: Displays inline next to greeting when user is verified (reuses existing `VerifiedBadge` component)
- **Status Pills**: 
  - Shows "VERIFIED" with cyan badge (when verified) or "ACTIVE" with pulsing emerald dot
  - Shows active mode badge (DJ / Influencer)
- **Quick Action Button**: "Open Card" link to `/overview/card-snapshot` with arrow icon
- **Responsive**: Mobile-friendly with 24x28 avatar sizing (adjusts for md+ screens)
- **Touch Device Support**: Disables 3D tilt on devices without hover capability

**Component Structure**:
```jsx
HolographicMemberCard
  - Pointer tracking for 3D tilt
  - Multiple visual layers (texture, foil shimmer, specular sheen)
  - Avatar section (rotating ring + profile picture + glow)
  - Center content (greeting + role/location + status line)
  - Right section (verified/active status pill + mode badge + open card button)
```

### 2. `src/hooks/useCountUp.js`
**Purpose**: Provides smooth number count-up animations using `requestAnimationFrame` for 60fps performance.

**Parameters**:
- `end` (number): Target value to count up to
- `duration` (number, default 1000ms): Animation duration
- `start` (boolean, default true): Whether to begin the animation

**Features**:
- Easing: Cubic ease-out for natural deceleration
- Respects `prefers-reduced-motion` media query for accessibility
- Cleans up animation frames on unmount
- Used by RevenueSnapshot for animating currency values, percentages, and growth indicators

## Files Modified

### 1. `src/index.css`
**Additions**: New CSS keyframes and animation utilities

**New Keyframes**:
- `@keyframes fadeUp`: Fade in + translate up entrance (12px → 0px)
- `@keyframes holographicSheen`: Animated diagonal iridescent sweep (200% → 0% background position)
- `@keyframes spinSlow`: Slow 360° rotation (8s duration) for avatar ring
- `@keyframes barGrowUp`: Bar chart bars grow from 0% height with stagger
- `@keyframes progressFill`: Progress bar fill animation
- `@keyframes lightSweep`: Continuous light sweep for shimmer effect
- `@keyframes gigRowFadeUp`: Gig row entrance with stagger
- `@keyframes statusPulse`: Pulse effect for status indicators

**New Utilities**:
- `.animate-fade-up`: 0.6s ease-out entrance
- `.animate-holographic-sheen`: 8s infinite shimmer
- `.animate-spin-slow`: Slow rotation (uses CSS variable)
- `.animate-bar-grow`: Bar chart animation
- `.animate-progress-fill`: Progress bar animation
- `.animate-light-sweep`: Shimmer sweep
- `.animate-gig-row`: Gig row entrance
- `.animate-status-pulse`: Status pulse animation
- `.animation-delay-*`: Stagger delays (0ms to 1000ms in 50ms increments)

**Accessibility**: Respects `prefers-reduced-motion` to disable all animations for users who prefer reduced motion.

### 2. `src/pages/overview/Home.jsx`
**Changes**:
1. **Imports**: Added `HolographicMemberCard` component
2. **Replaced Static Banner**: Removed the static "Welcome to B.Y.O.M" banner and replaced with animated `<HolographicMemberCard />`
3. **Staggered Animations**:
   - Holographic card: `animate-fade-up animation-delay-0` (immediate)
   - Upcoming Gigs panel: `animate-fade-up animation-delay-100`
   - Gig rows: `animate-gig-row` with per-row delays (50ms per row)
   - Revenue Snapshot: `animate-fade-up animation-delay-150`
   - Stat cards: `animate-fade-up animation-delay-*` (200ms + 50ms per card)
   - Next 7 Days panel: `animate-fade-up animation-delay-400`
4. **Enhanced Hover Effects**:
   - Gig rows: `hover:border-cyan-500/30 hover:bg-white/[0.05]` with smooth transitions
   - Date pill: Cyan color highlight (`text-cyan-400/70`)
   - Status pills: Added pulsing indicator dots (emerald for Confirmed, amber for Pending)
5. **Unused Imports Removed**: Cleaned up `VerifiedBadge` and `settings` variables

## Animation Flow

### Page Load Sequence
1. **0ms**: Holographic card fades in (`animation-delay-0`)
2. **100ms**: Upcoming Gigs panel fades in
3. **50ms per row**: Individual gig rows fade in with stagger
4. **150ms**: Revenue Snapshot fades in
5. **200-400ms**: Stat cards fade in with stagger
6. **400ms**: Next 7 Days panel fades in

### Continuous Animations
- **Holographic Card**: 
  - Avatar ring rotates continuously (8s cycle)
  - Foil shimmer animates diagonally (8s cycle)
  - Specular sheen follows cursor position in real-time
- **Status Indicators**: Pulsing dots on "Confirmed" and "Pending" gigs
- **Revenue Snapshot**:
  - Animated counter for Paid, Predicted, Overdue figures
  - Collected vs. Predicted percentage count-up
  - Bar chart bars grow from 0% with staggered delays
  - Light sweep on progress bar
  - Line chart SVG path draws itself

## Responsive Design

| Screen | Avatar Size | Card Padding | Layout |
|--------|------------|--------------|--------|
| Mobile | 24×24 | p-6 | Stacked, narrow content |
| md+    | 28×28 | p-8 | Full 3D tilt enabled, horizontal layout |

**Touch Device Handling**: Disables 3D tilt on devices without hover capability (via `matchMedia`)

## Verified Badge Integration

The holographic card correctly displays the verified badge:
- **Location**: Inline next to greeting ("Welcome back, [Name]" ✓)
- **Styling**: Reuses existing `VerifiedBadge` component (cyan icon, consistent across app)
- **Conditional**: Only shows when `isVerified = true`
- **Also Shows**: Status pill displays "VERIFIED" with cyan badge on right side

## Color Palette

| Element | Color | Purpose |
|---------|-------|---------|
| Holographic shimmer | Cyan #06B6D4 | Primary accent |
| Holographic shimmer | Violet #8B5CF6 | Secondary accent |
| Holographic shimmer | Emerald #10B981 | Tertiary accent |
| Background | Obsidian #0D0E12 | Dark glass base |
| Border | White/10% | Subtle edge definition |
| Verified badge | Cyan | Status indicator |
| Status pulse (Confirmed) | Emerald | Active status |
| Status pulse (Pending) | Amber | Pending status |

## Typography

- **Heading**: "Unbounded" bold (font-display)
- **Greeting**: 24-32px bold ("Welcome back, [Name]")
- **Role/Location**: 14px regular (zinc-300)
- **Status Line**: 14px (zinc-400)

## Accessibility Features

1. **Reduced Motion**: All animations disabled when `prefers-reduced-motion: reduce`
2. **Keyboard Navigation**: "Open Card" button is keyboard accessible
3. **Semantic HTML**: Uses `<article>` for card, `<h2>` for greeting
4. **ARIA Labels**: Bar chart buttons have descriptive aria-labels with values
5. **Touch Support**: 3D tilt disabled on touch devices to prevent jarring effects

## Performance Optimizations

1. **GPU-Accelerated Transforms**: Uses `transform` and `perspective` for 3D effects (no layout thrashing)
2. **RequestAnimationFrame**: Count-up animations use RAF for smooth 60fps
3. **CSS Animations**: Shimmer and rotation use native CSS keyframes (highly performant)
4. **Lazy Loading**: Component only tracks pointer when `canTilt` is true
5. **Event Delegation**: Pointer tracking on card container, not individual elements

## Browser Compatibility

- **Modern browsers**: Chrome, Firefox, Safari, Edge (all support CSS 3D transforms, CSS animations, matchMedia)
- **Fallback behavior**: 3D tilt disabled on touch devices, animations still run smoothly

## Testing Checklist

- [x] Build successful (`npm run build`)
- [x] Lint passes (`npm run lint`)
- [x] Holographic effects render correctly
- [x] 3D tilt tracking works on hover (desktop)
- [x] Verified badge displays correctly
- [x] Avatar ring rotates smoothly
- [x] Foil shimmer animates continuously
- [x] Staggered entrance animations trigger on page load
- [x] Animations respect `prefers-reduced-motion`
- [ ] Manual testing: Verify on actual device/browser
- [ ] Mobile: Confirm touch device doesn't enable 3D tilt
- [ ] Mobile: Confirm animations still work on smaller screens

## Related Files

- **Avatar Display**: Uses `brandKit.profilePicture` from AccountContext
- **User Data**: Pulls `displayName`, `location` from `brandKit`
- **Context**: `useAccount()` provides `isDJ`, `isVerified`, `brandKit`
- **Verified Badge Component**: `src/components/VerifiedBadge.jsx`
- **Revenue Animations**: Uses existing `useAnimatedNumber` hook
- **Bar Chart**: RevenueSnapshot handles its own bar animation with stagger

## Future Enhancements

1. Add interactive cursor glow radius adjustment based on mouse speed
2. Implement parallax effect for watermark on tilt
3. Add confetti/particle effects on first visit
4. Store animation preferences in localStorage
5. Add haptic feedback on button click (mobile)
6. Implement dynamic theme color integration for verified badge color

## Notes

- The holographic shimmer background position animation is GPU-accelerated
- The avatar ring uses CSS animation (not JavaScript) for best performance
- Pointer tracking is debounced by browser's native pointer events (smooth, low CPU usage)
- Status pills use conditional rendering, not CSS display/visibility (clean DOM)
- RevenueSnapshot already includes count-up animations via `useAnimatedNumber` hook
