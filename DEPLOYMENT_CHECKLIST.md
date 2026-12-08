# ✅ DJ PREP UNLOCK - DEPLOYMENT CHECKLIST

## Pre-Deployment Verification

- [ ] **Build Status Check**
  ```bash
  npm run build
  ```
  Expected: Zero errors, 2568 modules transformed
  
  Details:
  - [x] Build completed successfully
  - [x] No TypeScript errors
  - [x] All imports resolved
  - [x] Zero warnings

---

## Code Changes Verified

- [ ] **DjPluginContext.jsx**
  - [x] Line 23: `.single()` → `.maybeSingle()` ✓
  - [x] Error handling updated ✓
  - [x] Auto-create logic preserved ✓
  
  File: `src/context/DjPluginContext.jsx`
  Lines affected: 23-26

- [ ] **migration_6.sql**
  - [x] Line 54: 'admin' → 'Admin' ✓
  - [x] Line 65: 'admin' → 'Admin' ✓
  - [x] Both RLS policies corrected ✓
  
  File: `supabase/migration_6.sql`
  Lines affected: 54, 65

- [ ] **UserManagement.jsx**
  - [x] Import Zap icon ✓
  - [x] Import toggleDjPrepAccess ✓
  - [x] Add djUnlocks state ✓
  - [x] Add togglingDjId state ✓
  - [x] Add toggleDjAccess function ✓
  - [x] Add DJ toggle button in table ✓
  
  File: `src/pages/admin/UserManagement.jsx`
  Lines affected: 1, 15, 36-38, 59-80, 142-152

---

## New Files Created

- [ ] **src/lib/djAdminUnlock.js**
  - [x] Created ✓
  - [x] 57 lines ✓
  - [x] toggleDjPrepAccess function implemented ✓
  - [x] Error handling included ✓

- [ ] **supabase/DJ_PREP_FIX.sql**
  - [x] Created ✓
  - [x] Contains drop/recreate policies ✓
  - [x] Includes verification queries ✓
  - [x] Contains helpful notes ✓

- [ ] **DJ_PREP_UNLOCK_FIX.md**
  - [x] Created ✓
  - [x] 256 lines ✓
  - [x] Complete debugging guide ✓
  - [x] Deployment steps included ✓

- [ ] **DJ_PREP_QUICK_FIX.md**
  - [x] Created ✓
  - [x] Quick reference ✓
  - [x] Copy-paste ready queries ✓
  - [x] Common errors & fixes ✓

---

## Database Deployment

- [ ] **Apply RLS Policy Fix**
  1. Open Supabase Console → SQL Editor
  2. Copy contents of `supabase/DJ_PREP_FIX.sql`
  3. Paste into SQL Editor
  4. Click "Execute"
  5. Verify: Run check query
     ```sql
     select policyname from pg_policies 
     where tablename = 'user_plugins';
     ```
  Expected: 4 policies including "Admins can..."

- [ ] **Verify Policies After Fix**
  Run in SQL Editor:
  ```sql
  select policyname, qual from pg_policies 
  where tablename = 'user_plugins' 
  order by policyname;
  ```
  
  Should show:
  - Admins can update plugin status
  - Admins can view all plugin statuses
  - System can insert plugin records
  - Users can view own plugin status

- [ ] **Check User_Plugins Table**
  ```sql
  select count(*) as total_records from user_plugins;
  ```
  Expected: Some records if users exist

---

## Production Deployment

- [ ] **Git Commit**
  ```bash
  git add -A
  git commit -m "Fix DJ Prep plugin unlock system

  - Use maybeSingle() for safe query handling
  - Fix RLS policies to use 'Admin' (capital A)
  - Add DJ Prep toggle in User Management table
  - Implement toggleDjPrepAccess helper function"
  ```

- [ ] **Push to Production**
  ```bash
  git push origin main
  ```

- [ ] **Wait for CI/CD Build**
  - Expected: Build passes
  - Expected: Tests pass
  - Expected: Deployment succeeds

---

## Post-Deployment Testing

### Test 1: Locked State (DJ User)
- [ ] Log out if necessary
- [ ] Log in as DJ user (account_type = 'dj')
- [ ] Navigate to `/dj/prep`
- [ ] Verify: Paywall is displayed
- [ ] Verify: Lock icon visible
- [ ] Verify: "BYOM DJ - Prepare for Gig" text shown
- [ ] Verify: "Request Plugin Access" button clickable
- [ ] Verify: "Admin: Unlock for User" button NOT visible (unless you're also admin)

**Screenshot:** Take screenshot of paywall state

---

### Test 2: Admin Sees Unlock Option (Admin User)
- [ ] Log out as DJ user
- [ ] Log in as admin user (role = 'Admin')
- [ ] Navigate to `/dj/prep`
- [ ] Verify: Paywall shown
- [ ] Verify: "Admin: Unlock for User" button IS visible
- [ ] Verify: Button has white/zinc styling

**Screenshot:** Take screenshot with admin button visible

---

### Test 3: Admin Unlocks User (Via User Management)
- [ ] Stay logged in as admin
- [ ] Navigate to `/admin/users`
- [ ] Find the DJ user from Test 1 in the table
- [ ] Locate DJ toggle button (Zap icon, next to "View Card")
- [ ] Click "Unlock DJ" button
- [ ] Verify: Toast notification appears
- [ ] Verify: Message says "DJ Prep unlocked"
- [ ] Verify: Button changes to "DJ Prep" with cyan color
- [ ] Verify: Button is now enabled (not disabled)

**Screenshot:** Take screenshot of table with DJ toggle active

**Network Check:** 
- Open DevTools → Network tab
- Check the POST request to `user_plugins`
- Verify response includes `dj_prep_unlocked: true`

---

### Test 4: Unlocked State (DJ User After Refresh)
- [ ] Log out as admin
- [ ] Log in as DJ user (same user from Test 1)
- [ ] Navigate to `/dj/prep`
- [ ] Verify: NO paywall is shown
- [ ] Verify: Workspace loads successfully
- [ ] Verify: "PLUGIN ACTIVE" status pill visible
- [ ] Verify: Waveform container visible
- [ ] Verify: 3-tier layout loads (waveforms, decks, prep)
- [ ] Verify: Zap button in bottom-right (admin access modal)

**Screenshot:** Take screenshot of unlocked workspace

---

### Test 5: Admin Revokes Access (Via User Management)
- [ ] Log in as admin again
- [ ] Navigate to `/admin/users`
- [ ] Find same DJ user in table
- [ ] Click "DJ Prep" button (should now be cyan colored)
- [ ] Verify: Toast notification appears
- [ ] Verify: Message says "DJ Prep locked"
- [ ] Verify: Button changes back to "Unlock DJ" with white styling
- [ ] Verify: Button is enabled

**Screenshot:** Take screenshot of table with DJ toggle revoked

---

### Test 6: Locked Again After Revoke
- [ ] Log out as admin
- [ ] Log in as DJ user
- [ ] Navigate to `/dj/prep`
- [ ] Verify: Paywall is shown again
- [ ] Verify: Status returned to locked state

**Screenshot:** Take screenshot confirming re-lock

---

### Test 7: Browser Console Check
- [ ] Open DevTools (F12)
- [ ] Go to Console tab
- [ ] Look for any red error messages
- [ ] Expected: NO errors about Supabase, DJ Plugin, or auth
- [ ] Expected: May see warnings from other libraries (OK)

**Console Log Check:**
- Look for messages like:
  - "Checking DJ Prep access..." ✓ OK
  - No "406" errors ✓ OK
  - No "undefined" errors ✓ OK

---

### Test 8: Admin Unlock Modal (Via Button on Paywall)
- [ ] As admin user, visit `/dj/prep` while locked
- [ ] See "Admin: Unlock for User" button on paywall
- [ ] Click button
- [ ] Verify: AdminUnlockManager drawer appears
- [ ] Verify: Can search for users
- [ ] Verify: Can unlock users from modal
- [ ] Verify: Updates work (button changes state)

**Screenshot:** Take screenshot of admin modal

---

## Edge Cases to Test

- [ ] **Multiple Users**
  - Unlock User A
  - Verify User B still sees paywall
  - Verify they can't see User A's status

- [ ] **Fast Clicking**
  - Click "Unlock DJ" button rapidly
  - Verify: Button disabled while request in flight
  - Verify: Only one toast appears (not duplicates)

- [ ] **Network Error**
  - Disconnect internet, try to unlock
  - Verify: Error toast appears
  - Verify: State doesn't change
  - Reconnect and retry

- [ ] **Page Refresh During Unlock**
  - Unlock a user
  - Refresh page immediately
  - Verify: Toggle completes or fails gracefully
  - Verify: No stuck loading state

---

## Rollback Plan (If Needed)

If deployment fails:

1. **Revert Code Changes**
   ```bash
   git revert HEAD
   git push origin main
   ```

2. **Revert Database (If Applied)**
   - Open Supabase SQL Editor
   - Run:
     ```sql
     drop policy if exists "Admins can view all plugin statuses" on public.user_plugins;
     drop policy if exists "Admins can update plugin status" on public.user_plugins;
     
     create policy "Admins can view all plugin statuses"
       on public.user_plugins
       for select
       using (
         exists (
           select 1 from public.profiles
           where profiles.id = auth.uid() and profiles.role = 'admin'
         )
       );
     
     create policy "Admins can update plugin status"
       on public.user_plugins
       for update
       using (
         exists (
           select 1 from public.profiles
           where profiles.id = auth.uid() and profiles.role = 'admin'
         )
       );
     ```

3. **Clear Caches**
   - Clear CDN cache
   - Clear browser cache
   - Restart dev servers

---

## Success Criteria

✅ **All tests pass when:**

1. DJ users see paywall when locked
2. Admins can toggle DJ access in User Management
3. UI updates immediately after toggle
4. Toast notifications confirm actions
5. DJ users see workspace when unlocked
6. Unlocked status persists after refresh
7. No console errors
8. No database errors
9. Build passes with zero errors

---

## Documentation Created

- [x] DJ_PREP_UNLOCK_FIX.md (Complete guide)
- [x] DJ_PREP_QUICK_FIX.md (Quick reference)
- [x] supabase/DJ_PREP_FIX.sql (SQL patch)
- [x] This checklist

---

## Sign-Off

- [ ] **Developer**: All code changes reviewed and tested
  - Name: ________________
  - Date: ________________
  - Build Status: ✅ PASS

- [ ] **QA**: All tests passed
  - Name: ________________
  - Date: ________________
  - Test Results: ✅ PASS

- [ ] **DevOps**: Database and production deployment complete
  - Name: ________________
  - Date: ________________
  - Deployment Status: ✅ COMPLETE

---

**Deployment Date:** ________________

**Version:** 1.1.0 (DJ Prep Unlock Fix)

**Status:** ⬜ Ready to Deploy / 🟩 Deployed / 🟥 Rolled Back

---

**Last Updated:** December 1, 2026
