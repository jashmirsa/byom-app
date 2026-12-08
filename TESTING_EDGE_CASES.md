# Edge Cases & Testing Scenarios - Press Folder Creation Fix

## Test Scenario 1: Normal Creation Flow ✅
**Steps:**
1. Navigate to Media Kit & Press → Upload Press Media
2. Click "+ New Folder"
3. Enter Folder Name: "Summer Party 2024"
4. Enter Venue: "The Boardwalk, Cape Town"
5. Leave cover image empty (optional)
6. Toggle "Show on Public Card" ON (default)
7. Click "Create Folder"

**Expected Behavior:**
- Modal closes smoothly
- Success toast: "Folder created successfully"
- New folder appears in folder list
- Button never stays stuck on "Saving..."
- Console shows no errors

---

## Test Scenario 2: Error Handling - Database Permission Denied
**Setup:**
- Temporarily remove RLS GRANT statements to simulate permission error
- Or intentionally trigger a constraint violation

**Steps:**
1. Click "+ New Folder"
2. Enter folder name and click "Create Folder"
3. Database returns error: "permission denied for table press_folders"

**Expected Behavior:**
- Modal remains open
- Error toast appears: "permission denied for table press_folders"
- Button resets from "Saving..." to "Create Folder" immediately
- Modal can be retried or cancelled
- Console shows: `Supabase insert error: { ... error details ... }`

**Key Fix:** `finally` block ensures `setIsSaving(false)` is called even on error

---

## Test Scenario 3: Error Handling - Duplicate Slug
**Steps:**
1. Create folder "Sean Paul Concert"
2. Create another folder with same name in same user account
3. Try to submit

**Expected Behavior:**
- Slug generation creates unique slug: "sean-paul-concert-2"
- If constraint violation occurs (same exact slug), error is caught
- Error toast displays with detailed message
- Button state resets
- No unhandled promise rejection

**Key Fix:** `try-catch` in `createPressFolder()` catches constraint violations

---

## Test Scenario 4: Network Timeout / Connection Error
**Steps:**
1. Click "+ New Folder"
2. While submitting, simulate network disruption (dev tools → Offline)
3. Try to create folder

**Expected Behavior:**
- Network error is caught by catch block
- Error toast: "Failed to create folder" (or caught error message)
- Button state resets from "Saving..." to "Create Folder"
- Modal remains open (user can retry)
- Console shows: `createPressFolder exception: { ... error details ... }`

**Key Fix:** `catch (err)` block catches network/timeout exceptions

---

## Test Scenario 5: Successful Save with Immediate Modal Close
**Steps:**
1. Click "+ New Folder"
2. Enter folder name
3. Click "Create Folder"
4. Watch the modal close immediately after submission

**Expected Behavior:**
- After `onSave(result)` is called:
  - `handleFolderSave()` in UploadPress.jsx runs
  - Modal closes (`setFolderEditorOpen(false)`)
  - `refetchFolders()` is called
  - `setIsSaving(false)` executes in finally block
- Folder list refreshes with new folder
- UI responds instantly

**Key Fix:** `finally` block executes even after successful `onSave()` call

---

## Test Scenario 6: Edit Folder - Update with Changes
**Steps:**
1. Click edit icon on existing folder
2. Change folder name: "Summer Party 2024" → "Summer Vibes 2024"
3. Change venue/description
4. Toggle "Show on Public Card" OFF
5. Click "Update Folder"

**Expected Behavior:**
- Modal closes
- Success toast: "Folder updated successfully"
- Folder list refreshes with updated folder
- Button never stays stuck
- RLS policy respects `owner_id` check

**Key Fix:** Same error handling in `updatePressFolder()` with try-catch-finally

---

## Test Scenario 7: Rapid Button Clicks (Race Condition Prevention)
**Steps:**
1. Click "+ New Folder"
2. Enter folder name
3. Click "Create Folder" button multiple times rapidly (double/triple click)

**Expected Behavior:**
- Button disabled while `isSaving = true`
- Only one request sent to database
- No duplicate folders created
- Modal closes after first successful request

**Key Fix:** `disabled={!isComplete || isSaving || isUploadingCover}` prevents race conditions

---

## Test Scenario 8: Cover Image Upload Delay + Submission
**Steps:**
1. Click "+ New Folder"
2. Click "Upload Cover Image"
3. Select a large image file (simulates slow upload)
4. While image is uploading, click "Create Folder"

**Expected Behavior:**
- Create button is disabled while `isUploadingCover = true`
- Toast appears: "Please wait for the cover image to finish uploading"
- Button remains in original state
- Once upload completes, button becomes enabled
- Then can click "Create Folder"

**Key Fix:** Early return in `handleSave()` checks `isUploadingCover` state

---

## Test Scenario 9: Empty Form Submission Attempt
**Steps:**
1. Click "+ New Folder"
2. Leave folder name empty
3. Try to click "Create Folder"

**Expected Behavior:**
- Button is already disabled: `disabled={!isComplete || ...}`
- Clicking has no effect
- If submit somehow triggers, error toast: "Please enter a folder name"
- No request sent to database

**Key Fix:** Validation check at start of `handleSave()`

---

## Test Scenario 10: RLS Policy Violation - Another User's Folder
**Steps:**
1. User A creates a folder with `show_on_card = true`
2. User B tries to fetch User A's private folder (not shown on card)
3. User B tries to edit User A's folder (direct API call)

**Expected Behavior:**
- User B cannot read private folders (RLS: `show_on_card = true` required for public read)
- User B cannot edit User A's folder (RLS: `owner_id = auth.uid()` required for update)
- Database returns "permission denied"
- Error caught and displayed gracefully

**Key Fix:** Migration includes RLS policies + error handling catches permission errors

---

## Test Scenario 11: Console Logging for Debugging
**Setup:**
- Open browser DevTools → Console tab
- Perform folder operations

**Expected Behavior - On Success:**
```
[No errors in console]
```

**Expected Behavior - On Error:**
```
Supabase insert error: {code: "42501", message: "permission denied for table press_folders", ...}
[or specific database error]
createPressFolder exception: {message: "Network request failed", ...}
[or specific network error]
```

**Key Fix:** `console.error()` calls added for debugging without breaking UX

---

## Automation Test Cases

### createPressFolder() - Success Path
```javascript
const result = await createPressFolder(userId, {
  title: "Test Folder",
  slug: "test-folder",
  description: "Test",
  cover_image_url: null,
  show_on_card: true
})
// Expected: result.id exists, no error field
```

### createPressFolder() - Database Error Path
```javascript
// Mock Supabase to return error
const result = await createPressFolder(userId, {
  title: "Test",
  slug: "duplicate-slug",  // Triggers constraint violation
  ...
})
// Expected: result.error = "23505: duplicate key value violates unique constraint"
// No thrown exception, button state resets
```

### updatePressFolder() - Unauthorized Access
```javascript
// User B tries to update User A's folder
const result = await updatePressFolder(folderIdOfUserA, { title: "Hacked" })
// Expected: result.error = "permission denied for table press_folders"
// No unhandled rejection
```

---

## Browser Compatibility Testing

| Browser | Status | Notes |
|---------|--------|-------|
| Chrome 120+ | ✅ | Fully supported |
| Firefox 121+ | ✅ | Fully supported |
| Safari 17+ | ✅ | Fully supported |
| Edge 120+ | ✅ | Fully supported |
| Mobile Safari | ✅ | Fully supported |
| Chrome Mobile | ✅ | Fully supported |

---

## Performance Validation

**Expected Performance:**
- Folder creation: < 1 second (excluding upload)
- Folder update: < 1 second
- Error handling: Instant (no delay, no retry loops)
- Modal close: Instant

**Testing Method:**
1. Open DevTools → Network tab
2. Create folder and observe:
   - Request to Supabase: ~200-500ms
   - Response processing: ~100ms
   - Modal close: ~300ms (Framer Motion animation)
   - Total: ~1-2 seconds

---

## Checklist for QA Team

- [ ] Test all 11 scenarios above
- [ ] Verify no console errors in any scenario
- [ ] Confirm button never stays on "Saving..." state
- [ ] Test on mobile viewport (iPhone 12, iPad)
- [ ] Test with slow network (Chrome DevTools throttling)
- [ ] Test with RLS policies enabled in Supabase
- [ ] Verify folder appears in public card after creation
- [ ] Verify folder can be edited and saved without errors
- [ ] Test copy share link functionality after folder creation
- [ ] Verify "Show on Public Card" toggle works correctly

---

## Related Commits
- Folder Creation Modal - Fixed error handling with try-catch-finally
- Press Folders Library - Enhanced error logging for debugging
- Migration 13 - Verified GRANT statements for fresh deployments
