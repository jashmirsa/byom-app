# Press Media Folders & Shareable Show Galleries - Implementation Guide

## Overview

This implementation adds press media folders and shareable event galleries to the BYOM application, allowing Artists/DJs and Influencers to organize event photos (e.g., "Sean Paul Concert Set") and share them directly with promoters and brands.

## Database Schema

### New Table: `press_folders`

```sql
create table if not exists public.press_folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null default '',
  slug text not null,
  description text not null default '',
  cover_image_url text,
  show_on_card boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, slug)
);

create index if not exists press_folders_owner_idx on public.press_folders (owner_id, created_at desc);
```

**Fields:**
- `id`: Unique identifier for the folder
- `owner_id`: Reference to the user who owns this folder
- `title`: Display name (e.g., "Sean Paul Concert Set")
- `slug`: URL-safe unique slug per user (auto-generated from title)
- `description`: Optional event date/venue note (e.g., "The ICC Durban - Dec 2024")
- `cover_image_url`: Thumbnail image URL for the folder
- `show_on_card`: Boolean flag to control visibility on public booking card (default: true)
- `created_at`: Timestamp when folder was created
- `updated_at`: Timestamp when folder was last modified

**Note on existing press media:** Photos remain stored in the `press_kits` table's JSONB data structure. The `folder_id` can be added as an optional field within each photo object in future iterations to allow organizing existing photos into folders.

### Row-Level Security Policies

- **Owner access:** Users and admins can fully manage their own folders
- **Public read:** Folders with `show_on_card = true` and owned by approved profiles are publicly readable
- **Private folders:** Folders with `show_on_card = false` are hidden from public views

## Migration Script

Run the following SQL migration in your Supabase SQL editor:

```bash
# File: supabase/migration_13_press_folders.sql
# Already created - run in Supabase SQL editor
```

## File Structure

### New Files Created

1. **Backend/Library Files:**
   - `src/lib/pressFolders.js` - Supabase queries and folder operations
   - `src/hooks/usePressFolders.js` - React hooks for folder management

2. **Component Files:**
   - `src/components/FolderEditorModal.jsx` - Modal for creating/editing folders
   - `src/components/CardPressFolders.jsx` - Display folders on public card

3. **Page Files:**
   - `src/pages/media/UploadPress.jsx` - Updated with folder management UI
   - `src/pages/card/PublicGallery.jsx` - New public gallery page

### Modified Files

- `src/App.jsx` - Added new route for public gallery
- `src/pages/card/PublicCard.jsx` - Integrated press folder display

## Features

### 1. Folder Management (`/media/upload-press`)

**UI Components:**
- **Folders / Event Galleries Section** above the existing tag filters
- **+ New Folder Button** to create folders
- **Folder Grid** displaying existing folders with:
  - Folder title
  - Description/subtitle
  - Visibility badge (Public/Private)
  - Edit and Copy Link actions

**Folder Creation Modal:**
- Folder Name (required) - e.g., "Sean Paul Concert Set"
- Subtitle / Venue (optional) - e.g., "The ICC Durban - Dec 2024"
- Folder URL Slug (auto-generated from title, editable during creation)
- Cover Image URL (optional, defaults to first photo if not set)
- Show on Public Card toggle
- One-click Copy Share Link button (when public)

**Folder Operations:**
- Create new folders with auto-generated URL slugs
- Edit folder details (name, description, cover image, visibility)
- Toggle visibility on/off for public card
- Copy shareable links to clipboard
- Delete folders (photos remain in general press library)

### 2. Public Booking Card Integration (`/card/:username`)

**Features:**
- **Press Galleries Section** displays as sleek frosted-glass thumbnail cards
- **Folder Cards** show:
  - Cover image (or gradient default)
  - Folder title and description
  - Photo count badge
  - Hover effect with "View Gallery" action
- **Responsive Layout** adapts to mobile, tablet, and desktop

### 3. Shareable Public Gallery (`/card/:username/gallery/:slug`)

**Features:**
- **Public Route** (unauthenticated access)
- **Header Section:**
  - Back button to booking card
  - Folder title and description
  - Photo count badge
- **Responsive Masonry Gallery:**
  - Columnar layout (1 on mobile, 2 on tablet, 3 on desktop)
  - Hover effects showing preview and download options
- **Lightbox Viewer:**
  - Full-screen image viewing
  - Individual photo download button
  - Photo metadata display
- **Call-to-Action:**
  - Back to Booking Card link
  - Share functionality

## Styling

All components follow the existing design system:
- **Color Scheme:** Dark frosted-glass aesthetic
- **Typography:** Unbounded font for headings
- **Borders:** White/zinc borders with low opacity (10-30%)
- **Backgrounds:** Black with frosted-glass backdrop blur effect
- **Icons:** Lucide React icons (no emoji)
- **Interactions:** Smooth transitions and hover states

## Usage Instructions

### For Artists/DJs:

1. **Go to** Media Kit & Press → Upload Press Media (`/media/upload-press`)
2. **Create a Folder:**
   - Click "Create Your First Press Gallery Folder" or "+ New Folder"
   - Enter folder name (e.g., "Sean Paul Concert Set")
   - Add optional venue/date in subtitle
   - Set cover image (or leave blank for auto-default)
   - Toggle "Show on Public Card" to make it public
   - Click "Create Folder"
3. **Share the Gallery:**
   - Click "Copy Link" to get the shareable URL
   - Share with promoters/brands via email or messaging
4. **Manage Folders:**
   - Edit folder details anytime by clicking "Edit"
   - Toggle visibility on/off for public card
   - Delete folders when no longer needed

### For Visitors/Promoters:

1. **View Public Card:**
   - Visit artist's public card at `/card/:username`
2. **Explore Galleries:**
   - Scroll to "Press Galleries" section
   - Click on a folder to view full gallery
3. **View & Download Photos:**
   - Click photo to enlarge in lightbox
   - Click download icon to save high-res image
   - Scroll through gallery seamlessly

## API Functions

### `pressFolders.js` Exports:

```javascript
// Fetch all folders for a user (owner only)
fetchPressFolders(userId) → Promise<Array>

// Fetch public folders for a user
fetchPublicPressFolders(userId) → Promise<Array>

// Fetch single folder by ID
fetchPressFolder(folderId) → Promise<Object|null>

// Fetch folder by slug (for public gallery)
fetchPressFolderBySlug(userId, slug) → Promise<Object|null>

// Create new folder
createPressFolder(userId, folder) → Promise<Object|Error>

// Update existing folder
updatePressFolder(folderId, updates) → Promise<Object|Error>

// Delete folder
deletePressFolder(folderId) → Promise<{ok: true}|Error>

// Generate unique slug
generateUniqueFolderSlug(userId, title) → Promise<string>
```

### `usePressFolders.js` Hooks:

```javascript
// Fetch folders for authenticated user
usePressFolders(userId) → { folders, loading, error, refetch }

// Fetch public folders for a user (read-only)
usePublicPressFolders(userId) → { folders, loading, error }
```

## Routes

### Public Routes

- `GET /card/:username/gallery/:slug` - Public gallery page (unauthenticated)
- `GET /card/:username` - Public booking card with gallery section

### Protected Routes

- `GET/POST /media/upload-press` - Upload and manage press media + folders

## Security

- **Row-Level Security:** Folders are protected by RLS policies matching existing press media table
- **Public Access:** Only folders with `show_on_card = true` and owned by approved profiles are visible
- **User Isolation:** Users can only manage their own folders
- **Admin Override:** Admins have full access to all folders

## Future Enhancements

1. **Photo Assignment:** Link individual photos to folders via `folder_id` field in press media
2. **Folder Statistics:** Track views and downloads per gallery
3. **Album Covers:** Auto-generate cover from multiple photos
4. **Sharing Options:** Generate QR codes for gallery links
5. **Analytics:** Track which galleries are most popular with promoters
6. **Batch Operations:** Move multiple photos between folders at once
7. **Gallery Templates:** Pre-built folder themes (concert, event, campaign, etc.)
8. **Collaboration:** Allow multiple team members to edit shared folders

## Troubleshooting

### "Folder not found" Error
- Ensure folder exists and belongs to the user
- Check that `show_on_card = true` for public access
- Verify user profile status is "approved"

### Photos Not Appearing
- Confirm photos are uploaded and saved to press kit
- Check folder slug in URL matches database value
- Verify RLS policies are correctly configured

### Share Link Not Working
- Ensure folder has `show_on_card = true`
- Check that username in URL is correct (case-sensitive in URL path)
- Verify user profile status is "approved"

## Testing Checklist

- [ ] Create a new folder
- [ ] Edit folder details
- [ ] Toggle visibility on/off
- [ ] Copy share link (verify URL format)
- [ ] View public gallery (unauthenticated)
- [ ] Download photos from gallery
- [ ] Delete folder
- [ ] Verify folder appears on public card
- [ ] Test on mobile, tablet, and desktop viewports
- [ ] Test with multiple folders
- [ ] Verify styling matches frosted-glass aesthetic
