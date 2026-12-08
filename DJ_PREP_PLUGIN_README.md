# BYOM DJ: Prepare for Gig - Plugin Module

A professional gig preparation studio for DJs built with React, Vite, Tailwind CSS, and Supabase. This paid plugin module provides deck control, track curation, hot cue mapping, and performance tools.

## Architecture Overview

### Directory Structure

```
src/
├── components/dj-prep/           # DJ-specific components
│   ├── AdminUnlockManager.jsx     # Admin access control UI
│   ├── DjPrepHeader.jsx           # Workspace header with mode switcher
│   ├── DjPrepWorkspace.jsx        # Main layout container
│   ├── DjWaveformContainer.jsx    # Dual deck waveform displays
│   ├── DjDeck.jsx                 # Individual deck control (A/B)
│   ├── DjMixer.jsx                # 2-channel mixer center console
│   ├── DjCratesSidebar.jsx        # Track organization & crates
│   ├── DjTrackList.jsx            # Searchable track metadata table
│   └── DjTrackEditor.jsx          # Track editing & slicing tools
├── pages/dj/
│   └── DjPrep.jsx                 # Main page wrapper
├── context/
│   ├── DjPluginContext.jsx        # Plugin access & data management
│   └── DjEngineContext.jsx        # Web Audio API (future)
└── supabase/
    └── migration_6.sql            # Database schema & RLS policies
```

## Key Features

### 1. Paid Plugin Architecture

**Plugin Access Control:**
- `user_plugins` table tracks DJ Prep unlock status per user
- Admin-only unlock/revoke via `AdminUnlockManager` drawer
- RLS policies ensure users only see their own plugin status
- Admins can view and modify any user's access

**DjPluginGate Component:**
- Shows frosted glass paywall when plugin is locked
- Displays "PLUGIN ACTIVE" indicator when unlocked
- Provides admin unlock button for admins
- Blurs workspace preview in paywall state

### 2. Workspace Layout

**Three-Tier Grid System (Non-scrolling Desktop Workstation):**

1. **Upper Tier (25% height) - Waveforms**
   - Deck 1 waveform with real-time playback indicator
   - Deck 2 waveform with dual-deck mix visualization
   - Current playback time display in Unbounded font

2. **Middle Tier (42% height) - Control Console**
   - **Left (25%):** Deck A with track info, playback controls, tempo slider, hot cues
   - **Center (25%):** 2-channel mixer with volume faders, crossfader, channel indicators
   - **Right (25%):** Deck B mirroring Deck A functionality

3. **Lower Tier (33% height) - Prep Studio**
   - **Left (20%):** "BYOM GIG PREP" crates sidebar with create/delete crate actions
   - **Center (flex):** "TRACK LIST" searchable table with BPM, key, rating, hot cues
   - **Right (25%):** "BYOM TRACK EDITOR & SLICE UTILITY" with marker editing and beat slicing

### 3. Design System

**Visual Aesthetic:**
- Deep obsidian backgrounds (#09090B)
- Translucent frosted glass panels (bg-zinc-900/60 backdrop-blur-xl)
- Border: border border-white/10
- Cyan primary accents (#06B6D4) for active states
- Monochrome lucide-react icons only (NO emojis)

**Typography:**
- `font-display` (Unbounded): Logo, mode tabs, deck IDs, BPM/time readouts
- `font-sans` (Inter): Metadata tables, micro-controls, secondary text

**Mode Tabs:**
- `[PREPARE FOR GIG]` - Gig prep (default)
- `[PERFORMANCE]` - Live mixing (placeholder)
- `[TRACK EDITOR]` - Detailed editing (placeholder)

## Database Schema

### user_plugins Table
```sql
id UUID PRIMARY KEY
user_id UUID FK → auth.users (cascade delete)
dj_prep_unlocked BOOLEAN DEFAULT false
unlocked_at TIMESTAMPTZ
unlocked_by UUID FK → auth.users
created_at TIMESTAMPTZ
updated_at TIMESTAMPTZ
UNIQUE(user_id)
```

**RLS Policies:**
- Users can read their own plugin status
- Admins can read all plugin statuses
- Admins can update any user's plugin status
- System can insert plugin records

### dj_crates Table
```sql
id UUID PRIMARY KEY
user_id UUID FK → auth.users (cascade delete)
name TEXT NOT NULL
color_accent TEXT DEFAULT '#06B6D4'
created_at TIMESTAMPTZ
updated_at TIMESTAMPTZ
```

**RLS Policies:**
- Users can CRUD their own crates

### dj_crate_tracks Table
```sql
id UUID PRIMARY KEY
crate_id UUID FK → dj_crates (cascade delete)
title TEXT NOT NULL
artist TEXT NOT NULL
bpm NUMERIC
musical_key TEXT
rating INTEGER (0-5)
is_ready BOOLEAN DEFAULT false
hot_cues JSONB (array of {time, label})
edit_markers JSONB (array of {start, end, name})
created_at TIMESTAMPTZ
updated_at TIMESTAMPTZ
```

**RLS Policies:**
- Users can CRUD tracks only in their own crates

## Context Hooks

### useDjPlugin()
```javascript
{
  pluginStatus,              // { dj_prep_unlocked, unlocked_at, ... }
  crates,                    // Array of user's crates
  loading,                   // Loading state
  loadPluginStatus(),        // Reload plugin status
  loadCrates(),              // Reload crates list
  updatePluginStatus(userId, unlocked), // Admin only
  createCrate(name, colorAccent),
  updateCrate(crateId, updates),
  deleteCrate(crateId),
  addTrack(crateId, trackData),
  loadCrateTracks(crateId),
}
```

### useDjEngine() (Ready for Web Audio API)
```javascript
{
  decks: {                   // Placeholder for future
    a: { isPlaying, track, currentTime, ... },
    b: { isPlaying, track, currentTime, ... },
  },
  mixer: {                   // Placeholder for future
    crossfader,
    volume,
    eq: { low, mid, high },
  },
  play(),
  stop(),
  setCrossfader(),
  setVolume(),
  setPitch(),
  setHotCue(),
  playHotCue(),
}
```

## Component Hierarchy

```
DjPrep (Page)
└── DjPluginGate
    ├── Paywall UI (if locked)
    └── DjPrepWorkspace (if unlocked)
        ├── DjPrepHeader
        │   └── AdminUnlockManager (drawer)
        ├── DjWaveformContainer
        │   ├── Deck 1 Waveform
        │   └── Deck 2 Waveform
        ├── Middle Tier (3-column)
        │   ├── DjDeck (A)
        │   ├── DjMixer
        │   └── DjDeck (B)
        └── Lower Tier (3-column)
            ├── DjCratesSidebar
            ├── DjTrackList
            └── DjTrackEditor
```

## Routing

```
/dj/prep                     # Main DJ Prep workspace (gated)
```

Integrated into sidebar navigation under "BYOM DJ" section (DJ-only, hidden from influencer accounts).

## Future Enhancements

### Web Audio Engine (DjEngineContext ready)
- Dual deck playback with sync
- Crossfader mixing
- EQ controls (3-band)
- Tempo/pitch control
- Hot cue instant playback
- Beat detection & sync

### Advanced Features
- Audio file upload & import
- Waveform analysis & beat grid detection
- Real-time BPM/key detection
- Performance mode with FX chains
- Setlist generation
- Gig performance analytics

### Integration Points
- Link tracks from "Upload Mixes" section
- Export setlists to gig guide
- Send crate analytics to dashboard

## Admin Features

### Admin Unlock Manager
- **Access:** Admin users only (Zap icon in header)
- **Features:**
  - Search users by name, username, or email
  - Toggle DJ Prep unlock per user
  - View unlock history (unlocked_at, unlocked_by)
  - Real-time status updates
- **UI:** Full-screen slide-out drawer with scrollable user list

## Development Notes

- All styling uses Tailwind CSS with existing BYOM theme variables
- Components use `glass` utility for frosted glass effect
- Icons are monochrome `lucide-react` only
- RLS policies require authenticated user in auth context
- Database migrations are SQL files in `/supabase/migrations/`
- Context providers wrap the entire app in `main.jsx`

## Migration Applied

Run the Supabase migration to apply the schema:

```bash
supabase db push
```

This creates:
- `user_plugins` table with RLS
- `dj_crates` table with RLS
- `dj_crate_tracks` table with RLS
- Indexes on foreign keys for performance

## Testing the Module

1. **Lock/Unlock Flow:**
   - Non-admin user → sees paywall
   - Admin user → sees paywall + "Admin: Unlock for User" button
   - After admin unlocks → shows workspace

2. **Workspace Layout:**
   - Verify non-scrolling desktop layout on 1920x1080+
   - Test responsive behavior on smaller screens
   - Confirm waveforms render correctly

3. **Crate Management:**
   - Create/delete crates
   - Add tracks (future implementation)
   - Search functionality

4. **Admin Manager:**
   - Open as admin from workspace
   - Search users
   - Toggle unlock status
   - Verify real-time updates
