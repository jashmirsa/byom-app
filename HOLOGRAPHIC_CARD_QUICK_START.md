# Holographic Member Card & Dashboard Animation - Quick Start Guide

## What's New

The Overview Home page (`/overview/home`) now features:

1. **Animated Holographic Member Card Banner** - Replaces the static welcome message
2. **3D Tilt Effects** - Hover-activated 3D perspective transform with cursor tracking
3. **Staggered Entrance Animations** - Smooth fade-up choreography for all dashboard panels
4. **Enhanced Interactivity** - Hover effects on gig rows and status indicators

## Visual Overview

```
┌─────────────────────────────────────────────────┐
│  HOLOGRAPHIC MEMBER CARD (3D TILT + SHIMMER)   │
│  ┌────────────────────────────────────────────┐ │
│  │ ⭯ Welcome back, [Name] ✓                  │ │
│  │   DJ • Durban, South Africa                │ │
│  │   Your talent card, bookings & revenue...  │ │
│  │                        [VERIFIED] [DJ] [>] │ │
│  └────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────┘

Upcoming Gigs (staggered fade-in)
├─ [4 DEC] Event Name • Venue · City ✓
├─ [6 DEC] Event Name • Venue · City ⚡
└─ [8 DEC] Event Name • Venue · City ⏳

Revenue Snapshot          Stats (staggered)
[Chart animation...]      [Animated counters]

Next 7 Days (staggered fade-in)
[Calendar view]
```

## Component: HolographicMemberCard

**Location**: `src/components/HolographicMemberCard.jsx`

**Props**:
```jsx
<HolographicMemberCard 
  user={brandKit}        // { displayName, location, profilePicture }
  isDJ={isDJ}            // boolean
  isVerified={isVerified} // boolean
/>
```

**Features**:
- ✨ Holographic foil shimmer (animates continuously)
- 🎯 Cursor-following specular highlight
- 🔄 3D tilt effect on hover (desktop only)
- ⭯ Rotating avatar ring with cyan glow
- ✓ Verified badge display (inline with greeting)
- 📍 Role + location subtitle
- 🔘 Status pills (VERIFIED/ACTIVE)
- 🎯 "Open Card" quick action button

**Animations**:
- Entry: Fade up (0.6s ease-out)
- Continuous: Foil shimmer (8s infinite)
- Continuous: Avatar ring spin (8s infinite)
- Interactive: 3D tilt on pointer move

## Hook: useCountUp

**Location**: `src/hooks/useCountUp.js`

**Usage**:
```jsx
import useCountUp from '../hooks/useCountUp'

function MyComponent() {
  const displayValue = useCountUp(1000, 800) // Target: 1000, Duration: 800ms
  return <span>{displayValue}</span>
}
```

**Used by**: RevenueSnapshot for animating currency values, percentages, bar heights

## CSS Animations Available

All animations defined in `src/index.css`:

| Class | Effect | Duration | Use Case |
|-------|--------|----------|----------|
| `.animate-fade-up` | Fade in + slide up | 0.6s | Panel entrance |
| `.animate-holographic-sheen` | Diagonal shimmer | 8s | Card foil effect |
| `.animate-spin-slow` | 360° rotation | 8s | Avatar ring |
| `.animate-gig-row` | Fade + slide up | 0.5s | Gig row entrance |
| `.animate-status-pulse` | Pulse opacity | 2s | Status indicator |

**Stagger Delays**: `.animation-delay-0` through `.animation-delay-1000` (50ms increments)

## Implementation in Home.jsx

### 1. Import Components
```jsx
import HolographicMemberCard from '../../components/HolographicMemberCard'
```

### 2. Extract User Data
```jsx
const { isDJ, isVerified, brandKit } = useAccount()
```

### 3. Render Holographic Card
```jsx
<div className="mb-6 animate-fade-up animation-delay-0">
  <HolographicMemberCard 
    user={brandKit} 
    isDJ={isDJ} 
    isVerified={isVerified} 
  />
</div>
```

### 4. Add Staggered Animations to Sections
```jsx
{/* Upcoming Gigs section */}
<GlassCard className="animate-fade-up animation-delay-100 md:col-span-4">
  {/* Gig rows with per-row stagger */}
  {items.map((item, index) => (
    <div key={item.id} className="animate-gig-row" style={{ animationDelay: `${50 * index}ms` }}>
      {/* Row content */}
    </div>
  ))}
</GlassCard>

{/* Revenue Snapshot */}
<div className="animate-fade-up animation-delay-150">
  <RevenueSnapshot />
</div>

{/* Stats Cards */}
{stats.map((stat, index) => (
  <GlassCard key={stat.label} className="animate-fade-up" style={{ animationDelay: `${200 + index * 50}ms` }}>
    {/* Stat content */}
  </GlassCard>
))}
```

## Hover Effects Added

### Gig Rows
```jsx
className="... hover:border-cyan-500/30 hover:bg-white/[0.05] transition-all duration-200"
```

**Result**: Smooth cyan border highlight and subtle background lightening on hover

### Date Pill
Changed from zinc-400 to cyan-400/70 for better visual hierarchy

### Status Pills
Added pulsing indicator dots:
- Confirmed ✓: Emerald (#10B981)
- Pending ⏳: Amber (#F59E0B)

## Keyboard & Accessibility

✅ Animations respect `prefers-reduced-motion` media query
✅ 3D tilt disabled on touch devices (uses `matchMedia`)
✅ Keyboard navigation works for "Open Card" button
✅ Semantic HTML structure (`<article>`, `<h2>`, `<button>`)
✅ ARIA labels on interactive elements

## Performance Notes

✅ **GPU-Accelerated**: 3D transforms use hardware acceleration
✅ **CSS-Based**: Shimmer and rotation use native CSS keyframes (60fps)
✅ **RequestAnimationFrame**: Count-up animations synced to screen refresh
✅ **No Layout Thrashing**: Pointer tracking uses CSS variables only
✅ **Optimized Build**: Tailwind purges unused styles, animations are tree-shaken if unused

## Testing Checklist

- [ ] Page loads with smooth staggered animations
- [ ] Holographic card renders correctly with verified badge
- [ ] 3D tilt works on hover (desktop) - card tilts smoothly
- [ ] 3D tilt disabled on touch devices (mobile)
- [ ] Foil shimmer animates continuously
- [ ] Avatar ring rotates smoothly
- [ ] Gig rows fade in with stagger
- [ ] Hover effects work on gig rows
- [ ] Status pills show correct indicators (confirmed/pending)
- [ ] Currency toggle updates animations smoothly
- [ ] Respects `prefers-reduced-motion` (no animations if enabled)
- [ ] Mobile responsive - card looks good on small screens

## Customization

### Change Stagger Timing
Modify animation delays in Home.jsx:
```jsx
<div className="animate-gig-row" style={{ animationDelay: `${100 * index}ms` }}>
  {/* Change 50 to 100 for slower stagger */}
</div>
```

### Adjust Holographic Colors
Edit `src/components/HolographicMemberCard.jsx` foil gradients:
```jsx
background: `linear-gradient(135deg, 
  rgba(6, 182, 212, 0.1) 0%,      // Cyan
  rgba(139, 92, 246, 0.05) 50%,    // Violet
  rgba(16, 185, 129, 0.1) 100%)`,  // Emerald
```

### Change Animation Duration
Modify CSS in `src/index.css`:
```css
@keyframes fadeUp {
  /* 0.6s to 1s for slower entrance */
}

.animate-fade-up {
  animation: fadeUp 1s ease-out; /* Change 0.6s to 1s */
}
```

## Troubleshooting

**Q: 3D tilt not working on desktop**
A: Check if cursor is actually on the card area and browser supports 3D transforms

**Q: Animations feel stuttery**
A: Clear browser cache and rebuild: `npm run build`

**Q: Verified badge not showing**
A: Verify that `isVerified` context value is `true` and user data is loaded

**Q: Mobile looks broken**
A: Check responsive breakpoint - card uses `md:` classes for larger screens

## Browser Support

| Browser | 3D Tilt | Animations | CSS Grid |
|---------|---------|-----------|----------|
| Chrome 90+ | ✅ | ✅ | ✅ |
| Firefox 88+ | ✅ | ✅ | ✅ |
| Safari 14+ | ✅ | ✅ | ✅ |
| Edge 90+ | ✅ | ✅ | ✅ |

## Related Documentation

- **PNG Export**: `PNG_EXPORT_QUICK_START.md`
- **Existing Animation Patterns**: `src/index.css` shimmer effects
- **Card Components**: MyCardSnapshot, PressKit, GigGuide

## Questions?

Refer to:
1. `HOLOGRAPHIC_CARD_IMPLEMENTATION.md` - Detailed technical docs
2. `HolographicMemberCard.jsx` - Source code comments
3. `src/components/HoloRateCard.jsx` - Reference implementation (3D tilt pattern)
