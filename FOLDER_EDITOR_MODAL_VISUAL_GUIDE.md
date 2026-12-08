# FolderEditorModal - Visual Guide v2

## 🎨 Updated Modal Layout

### Modal Header
```
┌─────────────────────────────────────────┐
│  New Gallery Folder              [×]    │
└─────────────────────────────────────────┘
```

### Form Section - Folder Details

#### 1. Folder Name (Required)
```
Folder Name *
[__________________________________]
```

#### 2. Subtitle / Venue (Optional)
```
Subtitle / Venue (Optional)
[__________________________________]
```

#### 3. Folder URL Slug
```
Folder URL Slug
[__________________________________]
(disabled in edit mode - preserves share links)
URL-safe identifier (auto-generated if left blank)
```

---

### NEW: Cover Image Section

#### Case 1: No Cover Image Selected
```
Cover Image (Optional)

[  Upload Image  ] [ From Gallery ]
     (upload         (only if photos
      button)         exist)

JPG, PNG or WebP (max 15 MB)
```

#### Case 2: Cover Image Preview (After Upload)
```
Cover Image (Optional)

┌─────────────────────────────┐
│                             │
│   [Cover Image Preview]     │
│   (8rem height, rounded)    │
│                             │
└─────────────────────────────┘
  (hover shows delete button)

[  Upload Image  ] [ From Gallery ]

Click image to remove
```

#### Case 3: Photo Selector Open
```
Cover Image (Optional)

┌─────────────────────────────┐
│   [Photo Selector Open]     │
└─────────────────────────────┘

[  Upload Image  ] [ From Gallery ]

┌───────────────────────────────────────┐
│ Select from uploaded photos:          │
│                                       │
│  [□] [□] [□]                         │
│  Photo 1  Photo 2  Photo 3           │
│  (3-col grid, hover = ✓)             │
│                                       │
│  [□] [□] [□]                         │
│  Photo 4  Photo 5  Photo 6           │
└───────────────────────────────────────┘
(max-height: 128px, scrollable)
```

---

### Show on Card Section

```
☑ Show on public booking card

[  Copy Share Link  ]
  (only if checked)
```

---

### Action Buttons

#### Create Mode
```
┌─────────────┬──────────────────┐
│   Cancel    │  Create Folder   │
└─────────────┴──────────────────┘
```

#### Edit Mode
```
┌─────────────┬──────────────────┐
│   Cancel    │  Update Folder   │
└─────────────┴──────────────────┘
```

#### Saving State
```
┌─────────────┬──────────────────┐
│   Cancel    │  Saving...       │  (disabled)
└─────────────┴──────────────────┘
```

---

## 🎯 Interactions & States

### Upload Image Flow

```
1. User clicks "Upload Image" button
   ↓
   Hidden <input type="file"> opens
   ↓
2. User selects file from device
   ↓
   File validation:
   • Type check (JPEG/PNG/WebP only)
   • Size check (max 15 MB)
   ↓
   If invalid → Toast error, file cleared
   ↓
3. If valid → Show preview immediately
   ↓
   isUploadingCover = true (button shows "Uploading...")
   ↓
4. Upload to Supabase storage
   Path: {userId}/press-folders/gallery-cover-{timestamp}.jpg
   ↓
5. Upload succeeds:
   • Set coverImageUrl to storage URL
   • Show success toast: "Cover image uploaded successfully"
   • isUploadingCover = false (button shows "Upload Image")
   ↓
6. Upload fails:
   • Clear preview
   • Reset to previous coverImageUrl
   • Show error toast with error message
```

### Select from Gallery Flow

```
1. User clicks "From Gallery" button
   ↓
   showPhotoSelector = !showPhotoSelector
   ↓
2. Photo selector dropdown appears
   Shows 3-column grid of thumbnails
   ↓
3. User hovers over photo
   ↓
   Show green checkmark overlay
   ↓
4. User clicks photo
   ↓
   setCoverImageUrl(photo.dataUrl)
   setCoverImagePreview(photo.dataUrl)
   setShowPhotoSelector(false)
   ↓
5. Preview updates immediately
   ↓
   Show success toast: "Cover set to: {photo.name}"
```

### Delete Cover Flow

```
1. User hovers over cover preview image
   ↓
   Show delete button (trash icon, red background)
   ↓
2. User clicks delete button
   ↓
   handleRemoveCover()
   ↓
3. Cover preview disappears
   ↓
   coverImageUrl = ''
   coverImagePreview = null
   ↓
   Show info toast: "Cover image removed"
```

---

## 🎨 Styling Details

### Modal Container
- **Background:** `glass` class (frosted glass effect)
- **Border Radius:** `rounded-2xl`
- **Padding:** `p-6`
- **Max Width:** `max-w-md`
- **Max Height:** `max-h-[90vh]` (scrollable if needed)
- **Shadow:** Backdrop blur with `backdrop-blur-sm`

### Input Fields
- **Border:** `border border-white/10`
- **Background:** `bg-black/40`
- **Padding:** `px-3 py-2`
- **Text Color:** `text-white`
- **Placeholder:** `placeholder-zinc-500`
- **Focus State:** `focus:border-white/30 focus:outline-none`

### Cover Image Preview
- **Container:** `relative mb-3 rounded-lg border border-white/10 bg-black/40 h-32 w-full`
- **Image:** `w-full h-full object-cover`
- **Overlay:** `absolute inset-0 bg-black/40 opacity-0 hover:opacity-100`
- **Delete Button:** `p-2 bg-red-500/80 hover:bg-red-600 rounded-lg`

### Photo Selector
- **Container:** `border border-white/10 rounded-lg bg-black/60 p-3`
- **Max Height:** `max-h-32 overflow-y-auto`
- **Grid:** `grid grid-cols-3 gap-2`
- **Photo Items:** `h-16 rounded-lg border border-white/20 overflow-hidden`
- **Hover:** `hover:border-white/40 opacity-0 group-hover:opacity-100`

### Buttons
- **Upload/From Gallery:** `flex-1 flex items-center justify-center gap-2 py-2 text-xs`
- **Action Buttons:** `flex gap-3 pt-4` with `BUTTON_GHOST` and `BUTTON_PRIMARY` classes
- **Disabled State:** `opacity-50 cursor-not-allowed`

### Typography
- **Labels:** `text-xs font-medium text-zinc-400`
- **Field Names:** `text-xs font-medium text-zinc-400 mb-2`
- **Helper Text:** `text-xs text-zinc-500`
- **Titles:** `text-lg font-semibold text-white`

---

## 📱 Responsive Behavior

### Desktop (lg screens)
```
┌────────────────────────────────┐
│   Modal (max-w-md)             │
│                                │
│  [Folder Name________________] │
│  [Subtitle_________________]   │
│  [Slug__________________]       │
│  [Cover Image Preview]         │
│  [Upload] [From Gallery]       │
│  Photo Selector (3 columns)    │
│  [☑ Show on card]             │
│  [Copy Link]                   │
│  [Cancel] [Create Folder]      │
│                                │
└────────────────────────────────┘
```

### Tablet (sm/md screens)
```
┌────────────────────┐
│  Modal (95% width) │
│                    │
│  [Folder Name___]  │
│  [Subtitle______]  │
│  [Slug_________]   │
│  [Cover Preview]   │
│  [Upload] [Gallery]│
│  Photo Grid 2-col  │
│  [☑ Show on card] │
│  [Copy Link]       │
│  [Cancel][Create]  │
│                    │
└────────────────────┘
```

### Mobile (sm screens)
```
Modal scrolls vertically
All elements full width
Photo grid 2-3 columns
Buttons stack vertically if needed
```

---

## ♿ Accessibility

- **Keyboard Navigation:** Tab through all inputs
- **Labels:** All inputs have associated labels
- **ARIA Labels:** Buttons have descriptive labels
- **Focus States:** Visible focus rings on inputs
- **Color Contrast:** White text on dark backgrounds (passes WCAG AA)
- **Error Messages:** Announced via toast notifications
- **Loading States:** "Uploading..." feedback on button

---

## 🧪 Test Cases

### Upload Validation

```javascript
// Valid file (should succeed)
{ type: 'image/jpeg', size: 500000 } ✓

// Invalid type (should fail)
{ type: 'image/gif', size: 500000 } ✗
"Only JPEG, PNG, and WebP images are supported"

// File too large (should fail)
{ type: 'image/jpeg', size: 20000000 } ✗  // 20MB
"File must be under 15 MB"

// Valid PNG (should succeed)
{ type: 'image/png', size: 500000 } ✓

// Valid WebP (should succeed)
{ type: 'image/webp', size: 500000 } ✓
```

### Storage Path Examples

```
User ID: 550e8400-e29b-41d4-a716-446655440000

Uploaded covers stored at:
550e8400-e29b-41d4-a716-446655440000/press-folders/gallery-cover-1702083095000.jpg
550e8400-e29b-41d4-a716-446655440000/press-folders/gallery-cover-1702083096000.jpg
550e8400-e29b-41d4-a716-446655440000/press-folders/gallery-cover-1702083097000.jpg
```

---

## 🚀 Performance

### Image Compression
```
Input: 2000x2000 JPEG, 5MB
  ↓
Compressed to: 800x800 JPEG, ~200KB
  ↓
Stored in: Supabase storage (byom-media bucket)
  ↓
Returned URL: https://[project].supabase.co/storage/v1/object/public/byom-media/...
```

### Modal Performance
- Lazy loading of photo selector (only renders when opened)
- Reuses existing uploadMediaFile() utility (optimized)
- No duplicate image processing
- Efficient re-renders (controlled state)

---

## 🎁 User Experience Flow

```
1. User navigates to /media/upload-press
2. Clicks "New Folder" or "Create Your First Press Gallery Folder"
3. FolderEditorModal opens
4. Fills in Folder Name (required)
5. Adds Subtitle / Venue (optional)
6. Slug auto-generates, can be customized (optional)
7. Decides to add cover image:
   - Option A: Clicks "Upload Image", selects file, sees preview
   - Option B: Clicks "From Gallery", selects from press photos
8. Toggles "Show on public booking card" (default: on)
9. Clicks "Create Folder"
10. Modal closes, folder appears in gallery
11. User clicks "Copy Link" to share with promoters
12. Promoters visit: https://app.com/card/artist-username/gallery/sean-paul-concert-set
13. See beautiful gallery with cover image, photos, and download buttons ✨
```

---

**Version:** 2.0  
**Last Updated:** December 8, 2024  
**Status:** ✅ Production Ready
