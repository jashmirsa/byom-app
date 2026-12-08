# Press Folders FAQ & Usage Examples

## Frequently Asked Questions

### General

**Q: Where do I access the Press Folders feature?**
A: Go to Media Kit & Press → Upload Press Media (`/media/upload-press`). You'll see a "Press Galleries" section with your existing folders, or a "Create Your First Press Gallery Folder" button if you're just starting.

**Q: Can I have unlimited folders?**
A: Yes! There's no limit on the number of folders you can create. Organize as many event galleries as you need.

**Q: What file formats can I use for cover images?**
A: Use the same formats as your press photos: JPG, PNG, or WEBP. Max 15 MB.

**Q: Do my existing press photos appear in galleries?**
A: In phase 1, galleries are empty when created. In phase 2 (future), you'll be able to assign existing photos to folders. For now, you can add a cover thumbnail to the folder so it looks complete.

---

### Sharing & Visibility

**Q: How do I share a gallery with someone?**
A: Click the "Copy Link" button on the folder card in Upload Press Media. This copies the shareable URL to your clipboard. Send that link to promoters, brands, or anyone you want to share with. No login required to view!

**Q: Can I make a gallery private?**
A: Yes! Click "Edit" on the folder, toggle "Show on Public Card" OFF, then click "Update Folder". The gallery won't appear on your public booking card, but the direct link still works if someone has it. This is perfect for galleries you want to share on a need-to-know basis.

**Q: What if I delete a folder?**
A: The folder is removed from your library and from your public card. Photos don't get deleted - they remain in your press library. You can still access them in "All / General Press" section.

**Q: Can someone download photos from a public gallery?**
A: Yes! Visitors can click on any photo to enlarge it in a lightbox, then click the download button to save it. Perfect for giving promoters and brands easy access to high-res press shots.

---

### Organization

**Q: Can I rename a folder?**
A: Yes! Click "Edit" on the folder and change the title. The URL slug doesn't change (stays the same) so existing share links continue to work.

**Q: Can I move photos between folders?**
A: Not in phase 1. Each folder is currently a placeholder gallery. In phase 2, you'll be able to assign photos to folders and move them around.

**Q: Can I see how many photos are in each gallery?**
A: In phase 1, folders don't show photo counts yet. In phase 2, when photos are assigned to folders, the count will display in the gallery header.

**Q: Why would I create multiple folders instead of one big gallery?**
A: Multiple folders help organize different events or shoots:
- "Sean Paul Concert Set - Dec 2024"
- "Boohoo Campaign Shoot - Nov 2024"
- "Ministry of Sound Residency - Monthly"
- "Press Kit Assets - 2024"

This makes it easier for promoters to find exactly what they're looking for.

---

### Technical

**Q: What's a "URL slug" and why does it matter?**
A: A slug is the part of the URL that identifies your folder (e.g., `/card/mydj/gallery/sean-paul-concert-set`). It's auto-generated from your folder title and must be unique for your account. If two folders have similar names, the second gets a number appended (e.g., `-2`).

**Q: Can I edit the URL slug after creating a folder?**
A: No. Once created, the slug is permanent. This keeps existing share links working. If you really need to change it, delete the folder and create a new one with the desired name.

**Q: Are my private galleries really private?**
A: Galleries marked "Show on Public Card" OFF won't appear on your public booking card. However, if someone has the direct URL/link, they can still view it. This is by design - useful for selective sharing. If you want to completely hide a gallery, delete it.

**Q: What data is stored when someone views my gallery?**
A: This version doesn't track views or analytics. Download counts aren't logged either. Future phases may add analytics if requested.

---

### Browser & Mobile

**Q: Does this work on mobile?**
A: Yes! All UI is fully responsive. The gallery grid adapts from 1 column on mobile to 2 on tablet to 3 on desktop. Photos can be downloaded from mobile browsers too.

**Q: Which browsers are supported?**
A: Modern browsers (Chrome, Firefox, Safari, Edge). The feature uses standard web APIs and should work on any browser that supports ES6+ JavaScript.

**Q: Can I access this from my phone while out?**
A: Yes! The entire interface (folder management, gallery preview, sharing) works on mobile. Perfect for checking how your galleries look or sharing links on the fly.

---

## Usage Examples

### Example 1: Musician Sharing a Concert Recording

**Scenario:** You just performed at a major venue and want promoters to see photos from the show.

**Steps:**
1. Upload your concert photos to Press Media (tag them as "Live")
2. Create a new folder: "Ministry of Sound Residency - December 2024"
   - Title: "Ministry of Sound Residency - December 2024"
   - Venue: "Ministry of Sound, London"
   - Leave cover image blank (or upload a highlight shot)
   - Toggle "Show on Public Card" ON
3. Click "Copy Link"
4. Send the link to: venue managers, other DJs, booking agents
5. They can view all concert photos without registering
6. They can download high-res versions for press releases

**Result:** Promoters have an easy way to see your performance quality and can quickly share photos with their audience.

---

### Example 2: Influencer Sharing Campaign Content

**Scenario:** You just completed a brand campaign and want to share results with the brand.

**Steps:**
1. Create a new folder: "Boohoo Campaign - November 2024"
   - Title: "Boohoo Campaign - November 2024"
   - Venue/Details: "Instagram Reels & TikTok Content"
   - Cover: First photo from the campaign
   - Show on Public Card: ON
2. Copy the share link
3. Email the brand with the gallery link
4. Include in your invoice or campaign report
5. Brand can review content without requesting individual files

**Result:** Professional delivery of campaign content, easy for brands to curate and repost.

---

### Example 3: DJ Portfolio Building

**Scenario:** You want your public card to showcase different aspects of your work.

**Create Multiple Galleries:**

1. **"Live Performance Highlights"**
   - Shows energy and crowd interaction
   - Visible on public card

2. **"Studio Setup & Production"**
   - Behind-the-scenes content
   - Visible on public card

3. **"Event Appearances"**
   - Different venues and audiences
   - Visible on public card

4. **"Draft/Unused Content"**
   - Work in progress or archive
   - Visible OFF (kept private)

**Result:** Visitors to your card see a curated, professional portfolio organized by content type.

---

### Example 4: Selective Sharing for Negotiations

**Scenario:** You're negotiating with two venues and want to show different content to each.

**Setup:**
1. Create folder "Venue A - Exclusive"
   - Show on Public Card: OFF
2. Create folder "Venue B - Exclusive"
   - Show on Public Card: OFF

**Share:**
- Send Venue A's link only to Venue A
- Send Venue B's link only to Venue B
- Send main card link to general promoters

**Result:** Each venue sees tailored content without cluttering your public card. Great for contract negotiations!

---

## Integration Examples

### Code Example: Creating a Folder Programmatically

```javascript
import { createPressFolder, generateUniqueFolderSlug } from '@/lib/pressFolders'

async function createEventGallery(userId, eventName, eventDate) {
  // Generate unique slug from event name
  const slug = await generateUniqueFolderSlug(userId, eventName)

  // Create folder
  const result = await createPressFolder(userId, {
    title: eventName,
    slug,
    description: eventDate,
    cover_image_url: null, // Will default to first photo in phase 2
    show_on_card: true
  })

  if (result.error) {
    console.error('Failed to create folder:', result.error)
    return null
  }

  return result
}
```

### Code Example: Displaying Folders in Custom Component

```javascript
import { usePublicPressFolders } from '@/hooks/usePressFolders'
import CardPressFolders from '@/components/CardPressFolders'

export default function ArtistShowcase({ artistId }) {
  const { folders, loading } = usePublicPressFolders(artistId)

  if (loading) return <div>Loading galleries...</div>
  if (!folders.length) return <div>No galleries yet</div>

  return <CardPressFolders owner={artist} folders={folders} />
}
```

---

## Troubleshooting Guide

### "Gallery not found" or 404 Error

**Possible Causes:**
1. Folder doesn't have `show_on_card = true`
   - **Fix:** Edit folder and toggle on
2. Username in URL is incorrect or misspelled
   - **Fix:** Copy the correct username from your profile
3. User profile status is not "approved"
   - **Fix:** Contact admin to approve your account
4. Slug doesn't match - you created the folder with a different slug
   - **Fix:** Copy the correct slug from your folder management page

---

### "Copy Link" Button Doesn't Work

**Possible Causes:**
1. Browser doesn't support clipboard API (very old browser)
   - **Fix:** Use a modern browser (Chrome, Firefox, Safari, Edge)
2. HTTPS is not configured (some browsers block clipboard on HTTP)
   - **Fix:** Ensure site uses HTTPS
3. JavaScript error in console
   - **Fix:** Check browser console (F12) for errors

---

### Photos Not Showing in Gallery

**Current Limitation (Phase 1):**
- Photos aren't automatically assigned to folders yet
- Each folder is currently a placeholder with metadata
- Photos remain in your press library

**Workaround:**
- Add a cover image URL to the folder (goes at the top of the gallery page)
- Share the gallery link to others anyway - it establishes the gallery structure
- In phase 2, you'll assign photos directly to folders

---

### Folder Doesn't Appear on Public Card

**Possible Causes:**
1. `show_on_card` is toggled OFF
   - **Fix:** Edit folder and toggle on
2. Browser cache - old version loaded
   - **Fix:** Hard refresh (Ctrl+Shift+R or Cmd+Shift+R)
3. Changes not saved
   - **Fix:** Verify "Folder updated successfully" message appeared

---

## Tips & Best Practices

### For Maximum Impact:

1. **Use Descriptive Names**
   - ❌ Bad: "Concert 1", "Shoot 2"
   - ✓ Good: "Ministry of Sound - December 2024", "Boohoo Campaign"

2. **Add Venue/Date Information**
   - Include venue name and date in the description
   - Helps promoters remember specific performances
   - Makes galleries searchable in your own list

3. **Use Cover Images**
   - Set a visually striking cover image
   - First thing people see on your card
   - Makes galleries more appealing to click

4. **Organize by Event Type**
   - Separate live performances from studio shoots
   - Different from campaign/commercial content
   - Helps promoters find what they're looking for

5. **Maintain Regularly**
   - Delete old event galleries once they're no longer relevant
   - Keep newest galleries at the top (created_at sorting)
   - Update venue/date info if events change

### For Sharing:

1. **Cold Outreach**
   - Include gallery link in booking inquiries
   - Shows you're professional and organized
   - Saves back-and-forth email requests for photos

2. **Social Media**
   - Share gallery links in Instagram bio or Stories
   - Use in event announcements
   - Add to press releases and announcements

3. **Email Campaigns**
   - Include in newsletter to fans
   - Share with venues and promoters
   - Add to media kit downloads

---

## What's Coming in Phase 2

- Photo-to-folder assignment
- Batch operations (move multiple photos)
- Gallery statistics (views, downloads)
- Photo count badges on folder cards
- Dedicated folder cover upload
- Video gallery support
- Share folder with collaborators
- Folder templates and themes
