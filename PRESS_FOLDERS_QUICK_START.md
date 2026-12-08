# Press Folders Quick Start Guide

## 1. Apply Database Migration

Run this SQL in your Supabase SQL editor (make a copy to be safe):

```sql
-- File: supabase/migration_13_press_folders.sql
-- Run this ONCE in your Supabase SQL editor
```

**To Apply:**
1. Go to Supabase Dashboard → SQL Editor
2. Click "New Query"
3. Copy the entire contents of `supabase/migration_13_press_folders.sql`
4. Paste into the SQL editor
5. Click "Run"
6. Verify: Check Tables in Supabase - you should see `press_folders` table

## 2. Verify Files Are in Place

Check these files exist in your project:

**New Files:**
- ✓ `src/lib/pressFolders.js` - Folder API functions
- ✓ `src/hooks/usePressFolders.js` - React hooks
- ✓ `src/components/FolderEditorModal.jsx` - Folder creation modal
- ✓ `src/components/CardPressFolders.jsx` - Public card gallery display
- ✓ `src/pages/card/PublicGallery.jsx` - Public gallery page
- ✓ `supabase/migration_13_press_folders.sql` - Database migration

**Modified Files:**
- ✓ `src/pages/media/UploadPress.jsx` - Added folder management
- ✓ `src/pages/card/PublicCard.jsx` - Added gallery section
- ✓ `src/App.jsx` - Added gallery route

## 3. Test the Feature

### Create a Folder:
1. Go to Media Kit & Press → Upload Press Media
2. Scroll down to find "Create Your First Press Gallery Folder" button
3. Click to open the folder editor modal
4. Enter folder name (e.g., "Test Gallery")
5. Add description (e.g., "Test Event - Dec 2024")
6. Leave other fields as default
7. Click "Create Folder"
8. Verify folder appears in the "Press Galleries" section

### View Public Gallery:
1. Go to your public booking card (`/card/:yourusername`)
2. Scroll to "Press Galleries" section
3. Click on a folder card
4. Verify you're taken to `/card/:yourusername/gallery/:slug`
5. See gallery header and responsive image grid
6. Hover over images to see download button
7. Click image to open lightbox viewer

### Copy Share Link:
1. In Upload Press Media page, click folder's "Copy Link" button
2. Verify success notification appears
3. Paste link to test - should load public gallery
4. Share link with promoters/brands

## 4. Deployment

No additional deployment steps needed beyond your normal build/deploy process.

The feature uses:
- **Supabase table:** `press_folders` (created by migration)
- **Existing storage:** Photos remain in `press_kits` JSONB data
- **No new APIs:** Uses existing Supabase client configuration

## Common Tasks

### Sharing a Gallery

1. Go to Media Kit & Press → Upload Press Media
2. Hover over folder card → Click "Copy Link"
3. Send link to: `https://yourapp.com/card/:username/gallery/:slug`
4. Recipients can view and download photos (no login required)

### Making a Gallery Private

1. Go to Media Kit & Press → Upload Press Media
2. Click "Edit" on folder card
3. Toggle "Show on Public Card" OFF
4. Click "Update Folder"
5. Gallery no longer appears on public card
6. Direct link still works if someone has the URL

### Deleting a Gallery

1. Go to Media Kit & Press → Upload Press Media
2. Click "Edit" on folder card
3. Click "Delete Folder" (button appears in modal)
4. Confirm deletion
5. Photos remain in your press library (not deleted)

## Troubleshooting

### "Build Error: Module not found"
- Verify all new files are created correctly
- Check file paths match exactly (case-sensitive on Linux)
- Run `npm install` to ensure dependencies

### Gallery Not Showing on Card
- Verify folder has `show_on_card = true`
- Check you're viewing the correct username in URL
- Ensure your profile status is "approved"

### Photos Not Appearing in Gallery
- Currently, photos are uploaded to press library separately
- In phase 2, you'll assign photos to folders
- For now, any photos in press library can be downloaded from card

### Share Link Returns 404
- Verify folder slug in URL matches folder slug in database
- Check username spelling (case-sensitive)
- Ensure folder has `show_on_card = true`

## Next Steps

1. **Test thoroughly** in development
2. **Deploy to staging** for QA review
3. **Gather feedback** from beta users
4. **Phase 2 planning** for photo assignment to folders
   - Add `folder_id` to press media objects
   - Create UI for assigning/moving photos between folders
   - Filter gallery display by folder

## Support

For issues or questions:
1. Check the full implementation guide: `PRESS_FOLDERS_IMPLEMENTATION.md`
2. Review component code and comments
3. Check browser console for any JavaScript errors
4. Verify Supabase RLS policies are enabled
