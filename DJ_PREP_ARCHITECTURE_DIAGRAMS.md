# BYOM DJ Plugin - Architecture Diagram

## System Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              BYOM PLATFORM                              │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                           │
│  ┌──────────────────────┐  ┌──────────────────────┐  ┌───────────────┐  │
│  │   React Router       │  │   App Shell          │  │   Navigation  │  │
│  │  (/dj/prep route)    │  │  (AppShell wrapper)  │  │  (DJ section) │  │
│  └──────────────────────┘  └──────────────────────┘  └───────────────┘  │
│           │                           │                       │          │
│           └───────────────────────────┼───────────────────────┘          │
│                                       ▼                                   │
│                      ┌──────────────────────────────┐                    │
│                      │  DjPrep Page Component       │                    │
│                      │  (src/pages/dj/DjPrep.jsx)  │                    │
│                      └──────────────────┬───────────┘                    │
│                                         ▼                                 │
│                      ┌──────────────────────────────┐                    │
│                      │   DjPluginGate               │                    │
│                      │  (Access Control Wrapper)    │                    │
│                      └────────┬────────────┬────────┘                    │
│                               │            │                            │
│                    ┌──────────▼─┐    ┌────▼──────────┐                 │
│                    │  Paywall   │    │  Workspace    │                 │
│                    │  (Locked)  │    │  (Unlocked)   │                 │
│                    └────────────┘    └────┬──────────┘                 │
│                                           ▼                             │
│                      ┌──────────────────────────────┐                   │
│                      │  DjPrepWorkspace             │                   │
│                      │  (3-tier grid layout)        │                   │
│                      └────────────┬─────────────────┘                   │
│                                   ▼                                      │
│          ┌────────────────────────────────────────┐                     │
│          │  DjPrepHeader                          │                     │
│          │  (Logo, Tabs, Admin, Status)           │                     │
│          │  └─→ AdminUnlockManager (drawer)       │                     │
│          └────────────────────────────────────────┘                     │
│          ┌────────────────────────────────────────┐                     │
│          │  TIER 1: Waveforms (25%)               │                     │
│          │  ├─ DjWaveformContainer                │                     │
│          │  │  ├─ Deck 1 waveform                 │                     │
│          │  │  └─ Deck 2 waveform                 │                     │
│          │  └─ Animated gradient bars + time     │                     │
│          └────────────────────────────────────────┘                     │
│          ┌────────────────────────────────────────┐                     │
│          │  TIER 2: Control (42%)                 │                     │
│          │  ├─ DjDeck (A)      │  DjMixer  │      │                     │
│          │  │ Play/Stop        │ Crossfade │      │                     │
│          │  │ Tempo/Pitch      │ Faders    │      │                     │
│          │  │ Hot Cues (4)     │ EQ Ready  │      │                     │
│          │  │ Track info       │ CH1/CH2   │      │                     │
│          │  ├─ DjDeck (B)      │ Mixer     │      │                     │
│          │  │ (Mirror of A)    │ Controls  │      │                     │
│          │  └────────────────────────────┘       │                     │
│          └────────────────────────────────────────┘                     │
│          ┌────────────────────────────────────────┐                     │
│          │  TIER 3: Prep Studio (33%)             │                     │
│          │  ├─ Crates    │ Tracks │ Editor       │                     │
│          │  │ Sidebar    │ Table  │ Tools        │                     │
│          │  │ CRUD ops   │ Search │ Markers      │                     │
│          │  │ Colors     │ Columns│ Hot Cues     │                     │
│          │  │            │ BPM/Key│ Slicing      │                     │
│          │  └────────────────────────────────────┘                     │
│          └────────────────────────────────────────┘                     │
│                                                                           │
└─────────────────────────────────────────────────────────────────────────┘
                                   │
                    ┌──────────────┴──────────────┐
                    ▼                             ▼
         ┌────────────────────┐       ┌────────────────────┐
         │  React Contexts    │       │  Supabase Backend  │
         ├────────────────────┤       ├────────────────────┤
         │ • DjPluginContext  │       │ • Authentication   │
         │   - Crate CRUD     │       │ • Database (SQL)   │
         │   - Track data     │       │ • RLS Policies     │
         │   - Plugin status  │       │ • Real-time Sync   │
         │                    │       │                    │
         │ • DjEngineContext  │       │ Tables:            │
         │   - Deck control   │       │ • user_plugins     │
         │   - Mixer state    │       │ • dj_crates        │
         │   - FX (ready)     │       │ • dj_crate_tracks  │
         └────────────────────┘       └────────────────────┘
                    │                        │
                    └────────────┬───────────┘
                                 ▼
                    ┌────────────────────────┐
                    │  Web Audio API         │
                    │  (Phase 1 Ready)       │
                    │                        │
                    │  To implement:         │
                    │  • AudioContext        │
                    │  • Deck playback       │
                    │  • Crossfader mixing   │
                    │  • Tempo sync          │
                    │  • Effects chain       │
                    └────────────────────────┘
```

## Data Flow Diagram

```
┌─────────────────┐
│   Browser Auth  │
│  (Supabase)     │
└────────┬────────┘
         │
         ▼
┌─────────────────────┐
│  AuthProvider       │
│  currentUser.id     │
│  isAdmin            │
└────────┬────────────┘
         │
    ┌────┴────┐
    ▼         ▼
   User    Admin
    │         │
    └─────┬───┘
          ▼
  ┌──────────────────┐
  │ DjPluginProvider │
  │                  │
  │ On Mount:        │
  │ 1. Query         │
  │    user_plugins  │
  │ 2. Create record │
  │    if missing    │
  └────────┬─────────┘
           │
      ┌────┴────────────────┐
      ▼                     ▼
  ┌─────────────┐    ┌────────────┐
  │ pluginStatus│    │  crates[]  │
  │ dj_prep_    │    │            │
  │ unlocked    │    │ Query:     │
  │             │    │ dj_crates  │
  │ Watched by: │    │            │
  │ • DjGate    │    │ Watched by:│
  │ • Header    │    │ • Sidebar  │
  └─────────────┘    └────────────┘
       │                   │
  ┌────▼──────────────────┴───────┐
  │      User Interaction        │
  │                              │
  │ Locked: See paywall UI       │
  │ Unlocked: See workspace      │
  │                              │
  │ Crate CRUD:                  │
  │ • Create: insertInto()       │
  │ • Read: select()             │
  │ • Update: update()           │
  │ • Delete: delete()           │
  │                              │
  │ Track CRUD:                  │
  │ • Add to crate               │
  │ • Load from crate            │
  │ • Edit metadata              │
  │ • Delete from crate          │
  └────────┬─────────────────────┘
           │
      ┌────▼──────────────────────┐
      │  Supabase Realtime Sync   │
      │                           │
      │  RLS Guards:              │
      │  • User can only see own  │
      │  • Admin can see all      │
      │  • Automatic user_id filter
      └───────────────────────────┘
```

## Component Dependency Tree

```
App.jsx
└── DjPrep (Page)
    └── DjPluginGate
        ├── DjPrepWorkspace (if unlocked)
        │   ├── DjPrepHeader
        │   │   └── AdminUnlockManager (drawer)
        │   │       └── Supabase queries
        │   │
        │   ├── DjWaveformContainer
        │   │   ├── Deck 1 Waveform
        │   │   └── Deck 2 Waveform
        │   │
        │   ├── DjDeck (A)
        │   │   └── Hooks: useDjPlugin(), useDjEngine()
        │   │
        │   ├── DjMixer
        │   │   └── Visual representation
        │   │
        │   ├── DjDeck (B)
        │   │   └── Hooks: useDjPlugin(), useDjEngine()
        │   │
        │   ├── DjCratesSidebar
        │   │   └── Hooks: useDjPlugin()
        │   │
        │   ├── DjTrackList
        │   │   └── Hooks: useDjPlugin()
        │   │
        │   └── DjTrackEditor
        │       └── Hooks: useDjPlugin()
        │
        └── Paywall (if locked)
            └── Admin Unlock Button (if admin)
                └── AdminUnlockManager (drawer)
```

## Database Schema Relationship Diagram

```
┌─────────────────────┐
│   auth.users        │
│                     │
│ id (UUID) [PK]      │
│ email               │
│ created_at          │
└──────┬──────────────┘
       │
       │ FK (user_id)
       ▼
┌──────────────────────────┐
│   user_plugins           │
│                          │
│ id (UUID) [PK]           │
│ user_id (UUID) [FK]      │◄──── CASCADE DELETE
│ dj_prep_unlocked         │
│ unlocked_at              │
│ unlocked_by (UUID) [FK]  │
│ created_at               │
│ updated_at               │
│ UNIQUE(user_id)          │
└──────────────────────────┘
       │
   RLS: user_id = auth.uid() OR admin
       │
       │
       │ No direct FK
       ▼
┌──────────────────────────┐
│   dj_crates              │
│                          │
│ id (UUID) [PK]           │
│ user_id (UUID) [FK]      │◄──── CASCADE DELETE
│ name (TEXT)              │
│ color_accent (TEXT)      │
│ created_at               │
│ updated_at               │
└──────┬───────────────────┘
       │
   RLS: user_id = auth.uid()
       │
       │ FK (crate_id)
       ▼
┌──────────────────────────────┐
│   dj_crate_tracks            │
│                              │
│ id (UUID) [PK]               │
│ crate_id (UUID) [FK]         │◄──── CASCADE DELETE
│ title (TEXT)                 │
│ artist (TEXT)                │
│ bpm (NUMERIC)                │
│ musical_key (TEXT)           │
│ rating (INTEGER 0-5)         │
│ is_ready (BOOLEAN)           │
│ hot_cues (JSONB array)       │
│ edit_markers (JSONB array)   │
│ created_at                   │
│ updated_at                   │
└──────────────────────────────┘

RLS: Access through crate ownership
(user_id from crate)
```

## Paywall Flow Diagram

```
User visits /dj/prep
         │
         ▼
   AuthProvider verifies
   session.user exists
         │
         ▼
   DjPluginGate wraps page
         │
         ▼
   useDjPlugin() reads
   user_plugins table
         │
    ┌────┴────────────────────────────┐
    │                                 │
    ▼ (locked)                   ▼ (unlocked)
 Paywall UI                   Workspace
    │                              │
    ├─ Logo & title          Full 3-tier
    ├─ Description           layout
    ├─ CTA buttons           
    │  ├─ Request Access     Ready for:
    │  └─ Learn More         • Crate CRUD
    │                        • Track mgmt
    └─ Admin button          • Editing
       (if admin)            • Playback

Admin user path:
  ┌─ Click Admin unlock
  │  button (if admin)
  │
  ├─ AdminUnlockManager
  │  drawer opens
  │
  ├─ Search users
  │
  ├─ Toggle unlock
  │  → updatePluginStatus()
  │  → DB update
  │  → Local state refresh
  │
  └─ User sees workspace
     on next visit
```

## State Management Architecture

```
┌──────────────────────────────────────────┐
│          React Context Hierarchy         │
└──────────────────────────────────────────┘
                    │
         ┌──────────┼──────────┐
         ▼          ▼          ▼
    AuthContext  DJ Plugin   DJ Engine
                 Context     Context
         │          │          │
         ├─►────────┼──────────┤
         │          │          │
    Uses:      Uses:      Placeholder:
    • User ID  • Crates   • Deck A/B
    • isAdmin  • Tracks   • Mixer
    • Session  • Status   • Effects

              ▼
         Component Usage
         ┌────────────────────────────┐
         │  useAuth()                 │
         │  useDjPlugin()             │
         │  useDjEngine()             │
         └────────────────────────────┘
              │
        ┌─────┼─────┐
        ▼     ▼     ▼
      Comp  Comp  Comp
       1     2     3
```

---

This architecture ensures:
✓ Clean separation of concerns
✓ Proper data isolation via RLS
✓ Reusable context hooks
✓ Scalable component structure
✓ Ready for Web Audio integration
✓ Admin override capabilities
✓ Real-time Supabase sync
