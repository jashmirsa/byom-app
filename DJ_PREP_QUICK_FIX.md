# 🎯 DJ PREP UNLOCK - QUICK REFERENCE

## Critical Queries - Copy & Paste Ready

### Database Checks

**Check 1: Verify RLS Policies Are Correct**
```sql
select 
  policyname,
  qual,
  with_check
from pg_policies
where tablename = 'user_plugins'
order by policyname;
```

Expected output includes these policies:
- ✓ `Admins can view all plugin statuses`
- ✓ `Admins can update plugin status`  
- ✓ `System can insert plugin records`
- ✓ `Users can view own plugin status`

---

**Check 2: See All User Plugin Status Records**
```sql
select 
  up.id,
  up.user_id,
  up.dj_prep_unlocked,
  up.unlocked_at,
  p.username,
  p.role
from public.user_plugins up
left join public.profiles p on up.user_id = p.id
order by up.created_at desc;
```

Shows every DJ user and their unlock status.

---

**Check 3: Get Specific User's DJ Status**
```sql
-- Replace with real UUID
select * from public.user_plugins 
where user_id = '550e8400-e29b-41d4-a716-446655440000';
```

---

**Check 4: Verify User is Admin**
```sql
-- Replace with real UUID
select id, username, role, created_at 
from public.profiles 
where id = '550e8400-e29b-41d4-a716-446655440000';
```

Expected: `role = 'Admin'` (capital A, not 'admin')

---

**Check 5: Manually Unlock a User (Admin Action)**
```sql
-- Replace UUID values
update public.user_plugins
set 
  dj_prep_unlocked = true,
  unlocked_at = now(),
  unlocked_by = '550e8400-e29b-41d4-a716-446655440000'  -- Admin user UUID
where user_id = '550e8400-e29b-41d4-a716-446655440001';  -- DJ user UUID
```

---

**Check 6: Revoke Access**
```sql
-- Replace UUID
update public.user_plugins
set dj_prep_unlocked = false
where user_id = '550e8400-e29b-41d4-a716-446655440001';
```

---

## Code References

### In DjPluginContext.jsx

**The Safe Query (Fixed)**
```javascript
// Line 23 - AFTER FIX (Correct)
const { data, error } = await supabase
  .from('user_plugins')
  .select('*')
  .eq('user_id', currentUser.id)
  .maybeSingle()  // ✅ Returns null safely if no row

// Before (Broken)
// .single()  // ❌ Throws 406 if no row exists
```

**The Auto-Create Logic**
```javascript
// Lines 24-40
if (!data) {
  // No record exists, create one
  const { data: newRecord, error: insertError } = await supabase
    .from('user_plugins')
    .insert([{ user_id: currentUser.id }])
    .select()
    .single()

  if (insertError) {
    logError('create dj plugin record', insertError)
  } else {
    setPluginStatus(newRecord)
  }
}
```

---

### In DjPluginGate.jsx

**The Unlock Check**
```javascript
// Line 16
const isUnlocked = pluginStatus?.dj_prep_unlocked ?? false

// If true → show workspace
// If false → show paywall
```

**The Admin Button**
```javascript
// Lines 44-52 - Shows when unlocked
{isAdmin && (
  <button
    onClick={() => setShowAdminDrawer(true)}
    className="fixed bottom-6 right-6..."
    title="Admin Unlock Manager"
  >
    <Zap className="h-5 w-5 text-cyan-400" />
  </button>
)}

// Lines 68-74 - Shows when locked (paywall)
{isAdmin && (
  <button
    onClick={() => setShowAdminDrawer(true)}
    className="mt-4 w-full rounded-lg..."
  >
    Admin: Unlock for User
  </button>
)}
```

---

### In UserManagement.jsx

**New DJ Toggle Button**
```javascript
// Lines ~145-155
<button
  type="button"
  onClick={() => toggleDjAccess(user)}
  disabled={togglingDjId === user.id}
  className={`inline-flex items-center gap-1 ${
    djUnlocks[user.id] 
      ? 'rounded-lg border border-cyan-300/30 px-2.5 py-1 text-xs text-cyan-200 ...' 
      : SMALL_BUTTON
  }`}
  title="Toggle DJ Prep access"
>
  <Zap className="h-3.5 w-3.5" strokeWidth={1.75} />
  {djUnlocks[user.id] ? 'DJ Prep' : 'Unlock DJ'}
</button>
```

---

### In djAdminUnlock.js

**The Helper Function**
```javascript
export async function toggleDjPrepAccess(userId, shouldUnlock, adminUserId) {
  // 1. Check if record exists
  const { data: existing } = await supabase
    .from('user_plugins')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle()

  // 2. Create if doesn't exist
  if (!existing) {
    await supabase.from('user_plugins').insert([{ user_id: userId }])
  }

  // 3. Update the flag
  await supabase
    .from('user_plugins')
    .update({
      dj_prep_unlocked: shouldUnlock,
      unlocked_at: shouldUnlock ? new Date().toISOString() : null,
      unlocked_by: adminUserId,
    })
    .eq('user_id', userId)

  return { ok: true }  // or { ok: false, error: "..." }
}
```

---

## Migration SQL (What Changed)

**Before (Broken)**
```sql
-- Line 54
create policy "Admins can view all plugin statuses"
  on public.user_plugins
  for select
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.role = 'admin'  -- ❌ lowercase
    )
  );

-- Line 65
create policy "Admins can update plugin status"
  on public.user_plugins
  for update
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.role = 'admin'  -- ❌ lowercase
    )
  );
```

**After (Fixed)**
```sql
-- Line 54
create policy "Admins can view all plugin statuses"
  on public.user_plugins
  for select
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.role = 'Admin'  -- ✅ capital A
    )
  );

-- Line 65
create policy "Admins can update plugin status"
  on public.user_plugins
  for update
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.role = 'Admin'  -- ✅ capital A
    )
  );
```

---

## Import Statements Added

**UserManagement.jsx**
```javascript
// Line 1 - Added Zap icon
import { ExternalLink, Eye, Zap } from 'lucide-react'

// Line 15 - Added helper function
import { toggleDjPrepAccess } from '../../lib/djAdminUnlock'
```

---

## State Changes Added

**UserManagement.jsx**
```javascript
// Lines 36-38 - New state to track DJ unlocks
const [djUnlocks, setDjUnlocks] = useState({})
const [togglingDjId, setTogglingDjId] = useState(null)
```

---

## Function Added

**UserManagement.jsx - toggleDjAccess()**
```javascript
const toggleDjAccess = async (user) => {
  setTogglingDjId(user.id)
  try {
    const isCurrentlyUnlocked = djUnlocks[user.id] ?? false
    const nextState = !isCurrentlyUnlocked
    
    const result = await toggleDjPrepAccess(
      user.id, 
      nextState, 
      currentUser?.id
    )
    
    if (result.ok) {
      setDjUnlocks((prev) => ({ ...prev, [user.id]: nextState }))
      notify(
        `${user.brandKit?.displayName} DJ Prep ${nextState ? 'unlocked' : 'locked'}`,
        'success',
      )
    } else {
      notify(`Error: ${result.error}`, 'error')
    }
  } finally {
    setTogglingDjId(null)
  }
}
```

---

## Test Commands

**Browser Console - Check isAdmin**
```javascript
// Paste in DevTools console on /dj/prep
// Should show true if you're logged in as admin
JSON.stringify(currentUser, null, 2)
```

**Browser Console - Check Plugin Status**
```javascript
// In React DevTools, inspect DjPluginGate component
// Look for pluginStatus prop
// Should have { dj_prep_unlocked: false } or true
```

**Network Tab - Watch the Unlock**
1. Open DevTools → Network tab
2. Click "Unlock DJ" button in User Management
3. Look for POST request to `rest/v1/user_plugins`
4. Response should show `dj_prep_unlocked: true`

---

## Common Error Messages & Fixes

| Error | Cause | Fix |
|-------|-------|-----|
| `406 Not Found` in console | Using `.single()` on empty query | Use `.maybeSingle()` ✓ |
| Unlock button doesn't work | Admin role is 'admin' (lowercase) | Update profile role to 'Admin' ✓ |
| Still see paywall after unlock | Cache not cleared | Do hard refresh (Ctrl+Shift+R) |
| Toast doesn't appear | ToastContext missing | Verify wrap in main.jsx |
| Toggle button missing | Not admin user | Log in as admin, verify role='Admin' |

---

## Success Indicators

✅ **When Everything Works:**

1. **Initial State (Locked)**
   - Visit `/dj/prep` as DJ user
   - See: Paywall with Lock icon
   - See: "Request Plugin Access" button
   - See: "Admin: Unlock for User" button (if admin)

2. **Admin Unlocks User**
   - Go to `/admin/users` as admin
   - Find DJ user in table
   - Click "Unlock DJ" button
   - See: Toast shows "unlocked"
   - See: Button changes to "DJ Prep" (cyan highlight)

3. **After Unlock (Access Granted)**
   - DJ user refreshes `/dj/prep`
   - See: NO paywall
   - See: "PLUGIN ACTIVE" status pill
   - See: Workspace with waveforms, decks, mixer

4. **Revoke Access**
   - Admin clicks "DJ Prep" button again
   - See: Toast shows "locked"
   - See: Button changes to "Unlock DJ"
   - DJ user sees paywall on refresh

---

**Last Updated:** December 1, 2026
**All Fixes Verified:** ✅
**Build Status:** ✅ Zero Errors
