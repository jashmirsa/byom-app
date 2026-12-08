# Press Folders Technical Specification

## Component Architecture

### Data Flow

```
PublicCard (/card/:username)
  └── usePublicPressFolders(userId)
        └── fetchPublicPressFolders()
              └── Supabase query (show_on_card = true)
  └── CardPressFolders component
        └── Link to /card/:username/gallery/:slug

UploadPress (/media/upload-press)
  └── usePressFolders(userId)
        └── fetchPressFolders()
              └── Supabase query (all folders)
  └── FolderEditorModal
        └── createPressFolder() / updatePressFolder()
        └── generateUniqueFolderSlug()

PublicGallery (/card/:username/gallery/:slug)
  └── fetchCardOwner() - validate artist exists
  └── fetchPressFolderBySlug() - load folder data
  └── fetchMediaRows() - get press photos
  └── Filter photos by folder_id (future phase)
```

## Component Specifications

### FolderEditorModal.jsx

**Props:**
- `userId: string` - User ID for new folders
- `folder: Object|null` - Folder to edit, or null for new
- `onSave: Function` - Callback when folder is saved
- `onCancel: Function` - Callback when modal is closed
- `onCopyLink: Function` - Callback to copy share link

**Features:**
- Form validation (title required)
- Slug generation/uniqueness checking
- Error handling and notifications
- Create vs Edit mode detection
- Responsive modal layout

**Form Fields:**
```javascript
{
  title: string,              // Required, e.g. "Sean Paul Concert Set"
  description: string,        // Optional, e.g. "The ICC Durban - Dec 2024"
  slug: string,              // Auto-generated, editable on create only
  cover_image_url: string,   // Optional image URL
  show_on_card: boolean      // Public visibility toggle
}
```

### CardPressFolders.jsx

**Props:**
- `owner: Object` - User profile with username
- `folders: Array` - Array of folder objects to display

**Rendering:**
- Grid layout: responsive (1 col mobile, 2 col tablet, 3 col desktop)
- Folder cards with cover image/gradient
- Title, description, hover effects
- Link to `/card/:username/gallery/:slug`

**Visual Design:**
- 2.5D perspective on hover
- Frosted glass borders and backgrounds
- Gradient overlay on images
- ChevronRight icon indicating navigation

### PublicGallery.jsx

**Route Params:**
- `username: string` - Artist username
- `slug: string` - Folder slug

**Features:**
- Loading state with spinner
- Error handling (artist not found, gallery not found)
- Sticky header with back button
- Responsive masonry gallery
- Lightbox viewer integration
- Download buttons on hover and in lightbox

**Security:**
- Validates folder `show_on_card = true` before rendering
- Uses public read RLS policy
- No authentication required

## Database Schema Details

### press_folders Table

```sql
CREATE TABLE public.press_folders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT '',
  slug TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  cover_image_url TEXT,
  show_on_card BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(owner_id, slug)
);

CREATE INDEX press_folders_owner_idx ON public.press_folders(owner_id, created_at DESC);
```

### RLS Policies

**Policy: press_folders_owner_all**
- Allows owners and admins full CRUD access to their own folders

**Policy: press_folders_public_read**
- Allows anyone to SELECT folders where:
  - `show_on_card = true` AND
  - Owner's profile `status = 'approved'`

## API Functions

### pressFolders.js

#### fetchPressFolders(userId)
```javascript
// Returns all folders for a user (requires auth)
// Used in: UploadPress (authenticated context)
// Query: SELECT * FROM press_folders WHERE owner_id = ? ORDER BY created_at DESC
// Returns: Array<Object>
```

#### fetchPublicPressFolders(userId)
```javascript
// Returns public folders only (show_on_card = true)
// Used in: PublicCard (unauthenticated context)
// Query applies RLS policy automatically
// Returns: Array<Object>
```

#### fetchPressFolderBySlug(userId, slug)
```javascript
// Returns single folder by owner + slug
// Used in: PublicGallery (unauthenticated context)
// Returns: Object|null
// Security: Verifies show_on_card via RLS on subsequent queries
```

#### createPressFolder(userId, folder)
```javascript
// Creates new folder with auto-generated slug
// Input: { title, slug?, description, cover_image_url, show_on_card }
// Returns: Created folder object or { error: string }
```

#### updatePressFolder(folderId, updates)
```javascript
// Updates existing folder
// Input: Partial folder object
// Sets updated_at automatically
// Returns: Updated folder object or { error: string }
```

#### generateUniqueFolderSlug(userId, title)
```javascript
// Ensures slug uniqueness per user
// Appends numeric suffix if needed (e.g., "folder-1", "folder-2")
// Returns: Promise<string> unique slug
```

## Hooks

### usePressFolders(userId)
```javascript
// Authenticated hook for user's own folders
// Refetches on userId change
// Returns: { folders: Array, loading: Boolean, error: String, refetch: Function }
// Used in: UploadPress (edit/delete operations)
```

### usePublicPressFolders(userId)
```javascript
// Public hook for reading other users' galleries
// Works unauthenticated
// Returns: { folders: Array, loading: Boolean, error: String }
// Used in: PublicCard (displaying galleries)
```

## State Management

### UploadPress Component State

```javascript
const [folders, setFolders] = useState([])           // Folder list
const [folderEditorOpen, setFolderEditorOpen] = useState(false)
const [editingFolder, setEditingFolder] = useState(null)
// + existing photo upload state
```

### PublicCard Component State

```javascript
const [pressFolders, setPressFolders] = useState([])  // Fetched galleries
// Fetched on mount and when userId changes
```

### PublicGallery Component State

```javascript
const [owner, setOwner] = useState(null)              // Artist profile
const [folder, setFolder] = useState(null)            // Folder object
const [photos, setPhotos] = useState([])              // Photos in folder
const [loading, setLoading] = useState(true)
const [error, setError] = useState(null)
const [lightboxId, setLightboxId] = useState(null)    // For lightbox
```

## Styling System

All components use existing CSS utility classes from `src/lib/classes.js`:

- `BUTTON_GHOST` - White text button on transparent background
- `BUTTON_PRIMARY` - Filled button with white background

**Responsive Classes:**
- `sm:`, `lg:` - Tailwind breakpoints
- `columns-1`, `sm:columns-2`, `lg:columns-3` - Masonry layout

**Glass Morphism:**
- `glass` - Applied by default via Tailwind class (see index.css)
- Provides frosted glass effect with backdrop blur

**Color Palette:**
- Backgrounds: `bg-black/20`, `bg-black/40`, `bg-midnight-950`
- Borders: `border-white/10`, `border-white/20`, `border-white/30`
- Text: `text-white`, `text-zinc-300`, `text-zinc-400`, `text-zinc-500`

## Error Handling

### Validation Errors
- **Folder name required:** Client-side validation in modal
- **Slug conflict:** Server query checks uniqueness before insert
- **User not found:** Early return in route handler

### Network Errors
- All Supabase queries use `logError()` utility
- Toast notifications inform users of failures
- Graceful degradation (show empty state vs errors)

### RLS Policy Violations
- Supabase returns 403 Forbidden automatically
- Logged via `logError()` with error code
- User receives generic "Could not load" error message

## Performance Considerations

### Query Optimization
- Folders indexed on `(owner_id, created_at DESC)` for quick lookup
- `fetchPublicPressFolders` returns only necessary fields
- Photos loaded separately in PublicGallery to avoid massive joins

### Component Re-renders
- Folders fetched once on component mount
- `usePressFolders` hook returns stable refetch function
- Lightbox image doesn't re-fetch on modal open

### Bundle Size
- Dynamic import in `usePublicPressFolders` to avoid circular dependency
- Lucide icons tree-shake unused icons

## Future Integration Points

### Phase 2: Photo Assignment
```javascript
// Extend press media objects with folder_id:
{
  id: string,
  folder_id: string | null,  // NEW: Link to folder
  ...existing fields
}

// Add filter in PublicGallery:
const folderPhotos = media.pressMedia.filter(p => p.folder_id === folder.id)
```

### Phase 3: Advanced Features
- Gallery statistics (views, downloads per folder)
- Video support (store video URLs in folder)
- Batch operations (move multiple photos at once)
- Folder sharing (allow multiple editors)
- Gallery templates with preset styling

## Testing Strategy

### Unit Tests
- Slug generation handles duplicates
- Form validation rejects empty titles
- Share link generation creates correct URLs

### Integration Tests
- Create folder → verify in list → delete → verify removal
- Public gallery loads without auth
- RLS policies block unauthorized access

### E2E Tests
- Create folder with all fields
- Edit existing folder
- Share link works from browser
- Download photo from public gallery
- Mobile viewport rendering

## Deployment Checklist

- [ ] Database migration applied to production
- [ ] All new files included in build
- [ ] Environment variables configured (if any)
- [ ] Supabase RLS policies verified
- [ ] Storage bucket permissions checked (for cover images)
- [ ] Public routes accessible from internet
- [ ] Error logging configured
- [ ] Test with real user data
- [ ] Mobile/tablet responsive testing
- [ ] Browser compatibility testing
