# Press Folders - Deployment Guide

## Pre-Deployment Checklist

- [ ] Code review completed
- [ ] Staging environment tested
- [ ] All files committed to version control
- [ ] Documentation reviewed
- [ ] Database migration script ready
- [ ] RLS policies verified
- [ ] Browser compatibility tested
- [ ] Mobile/tablet responsive tested

## Step-by-Step Deployment

### 1. Database Migration (MUST DO FIRST)

**Timing:** Run this BEFORE deploying application code

**Steps:**
1. Open Supabase Dashboard → SQL Editor
2. Click "New Query"
3. Copy entire contents of `supabase/migration_13_press_folders.sql`
4. Paste into the SQL editor
5. Click "Run"
6. Wait for confirmation message

**Verification:**
1. Go to Supabase Dashboard → Tables
2. Scroll to find `press_folders` table
3. Verify table exists with correct columns:
   - `id`, `owner_id`, `title`, `slug`, `description`
   - `cover_image_url`, `show_on_card`, `created_at`, `updated_at`
4. Verify index exists: `press_folders_owner_idx`

**Rollback (if needed):**
```sql
DROP TABLE IF EXISTS public.press_folders;
```

---

### 2. Application Code Deployment

**Method 1: Git Push (Recommended)**
```bash
git add .
git commit -m "feat: Add press folders and shareable galleries

- Create press_folders table with RLS policies
- Add folder management UI to UploadPress
- Add gallery display to PublicCard
- Add public gallery page at /card/:username/gallery/:slug
- Add documentation and guides

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"

git push origin main
```

**Method 2: Manual Deploy
1. Ensure all files are included in build
2. Run `npm run build`
3. Deploy dist folder to hosting

---

### 3. Post-Deployment Verification

**Immediate Checks (5 mins):**
1. Load app homepage - no errors
2. Navigate to `/media/upload-press` - renders correctly
3. Check browser console (F12) - no JavaScript errors
4. Load public card at `/card/:username` - renders correctly

**Feature Checks (10 mins):**
1. Click "Create Your First Press Gallery Folder"
2. Modal opens without errors
3. Enter folder name and create
4. Folder appears in list
5. Click "Copy Link" - no errors
6. Edit folder - opens modal with existing data
7. Toggle visibility - saves correctly
8. Delete folder - removes from list

**Public Gallery Checks (5 mins):**
1. Create a folder with `show_on_card = true`
2. Copy share link
3. Open in new tab/window (unauthenticated)
4. Gallery page loads without errors
5. Click back button - returns to card
6. Photos grid displays (once photos are assigned)

**Mobile Testing (5 mins):**
1. Open `/media/upload-press` on mobile
2. Folder management interface renders correctly
3. Create folder modal works on small screen
4. Public card gallery section responsive
5. Gallery page scrollable and usable

---

## Monitoring

### Error Logging

Check error logs for:
- Supabase query errors (look for `pressFolders` in logs)
- RLS policy violations (403 Forbidden errors)
- Storage access errors (if using cover images from storage)

### User Feedback

Monitor for:
- Folder creation failures
- Share link issues
- Gallery not loading errors
- Mobile experience issues

### Performance

Monitor for:
- Slow folder listing queries
- Heavy storage bandwidth usage (if many photos downloaded)
- Database connection issues

---

## Rollback Plan

If critical issues found:

### Option 1: Soft Rollback (Hide Feature)
```
1. Comment out routes in src/App.jsx
2. Remove folder sections from UploadPress and PublicCard
3. Redeploy application
4. Keep database in place for future restoration
```

### Option 2: Full Rollback
```sql
-- In Supabase SQL Editor:
DROP TABLE IF EXISTS public.press_folders CASCADE;

-- Then redeploy application without feature code
```

---

## Communication Plan

### For Users
**Announcement (email/in-app):**
```
Subject: New Feature: Press Galleries 🎉

We've added Press Galleries to Media Kit & Press!

Organize your event photos into shareable galleries:
- Create folders for different events (e.g., "Concert Set Dec 2024")
- Share direct links with promoters and brands
- Galleries appear on your public booking card
- Visitors can download photos without signing up

👉 Get started: Media Kit & Press → Upload Press Media

Questions? Check our FAQ: [link to docs]
```

### For Support Team
**FAQ for Support:**
- How do I create a folder? → See PRESS_FOLDERS_FAQ.md
- How do I share a gallery? → Copy Link button in folder management
- Can I delete a gallery? → Yes, photos remain in press library
- Is it public by default? → Yes, toggle to make private

---

## Configuration

### Environment Variables
No new environment variables required. Uses existing Supabase configuration.

### Feature Flags
No feature flags currently. Feature is fully enabled on deploy.

### Admin Settings
No admin dashboard changes needed. RLS policies handle access control.

---

## Documentation Deployment

Deploy documentation files to your docs site:
1. `PRESS_FOLDERS_IMPLEMENTATION.md` - Full guide
2. `PRESS_FOLDERS_QUICK_START.md` - Quick start
3. `PRESS_FOLDERS_TECHNICAL_SPEC.md` - Technical details
4. `PRESS_FOLDERS_FAQ.md` - User FAQ

---

## Verification Credentials

### Test Account Setup

Create test user accounts with different roles to verify:

**Test Case 1: DJ/Artist**
- Username: `test-artist-dj`
- Create a folder
- Verify on public card
- Share link with another browser

**Test Case 2: Influencer**
- Username: `test-influencer`
- Create multiple folders
- Verify visibility toggling
- Test on mobile

**Test Case 3: Suspended/Pending Account**
- Verify galleries don't appear on card
- Verify public gallery returns 404

---

## Scheduled Tasks

No scheduled tasks required. Database is handled by Supabase.

---

## Version Notes

**Release:** Version with Press Folders Feature
**Branch:** main
**Deployment Date:** [Set during deployment]
**Database Migrations:** 1 (migration_13_press_folders.sql)
**Breaking Changes:** None
**Deprecations:** None

---

## Contacts

For deployment issues:
1. Check error logs in Supabase Dashboard
2. Review browser console (F12) for client-side errors
3. Check application logs for server-side errors
4. Contact development team with logs

---

## Success Criteria

✅ Feature is successfully deployed when:
- Supabase table exists with correct schema
- Application builds without errors
- `/media/upload-press` renders folder management UI
- Users can create/edit/delete folders
- Public card shows gallery section
- Public gallery route works at `/card/:username/gallery/:slug`
- No JavaScript console errors
- Mobile/tablet/desktop all work correctly
- Share links are copyable and functional

## Post-Launch

After 24 hours:
1. Review error logs for any issues
2. Monitor user feedback
3. Check database query performance
4. Plan Phase 2 (photo assignment to folders)

Good luck with your deployment! 🚀
