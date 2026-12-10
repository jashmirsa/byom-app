/**
 * PNG Image Export Utility
 * 
 * This module provides pixel-accurate, high-resolution PNG export functionality for DOM elements.
 * It's specifically designed for card-based components to handle CORS-safe image inlining,
 * font readiness, layout expansion, and clean UI filtering.
 * 
 * Usage:
 * 
 * 1. Import the utility:
 *    import { exportCardAsImage } from '../../lib/exportCardAsImage'
 * 
 * 2. Create a ref to your card element:
 *    const cardRef = useRef(null)
 * 
 * 3. Add the ref to your card/element:
 *    <GlassCard ref={cardRef} className="...">
 *      {/* Card content */}
 *    </GlassCard>
 * 
 * 4. Create a handler to export:
 *    const handleExport = async () => {
 *      try {
 *        await exportCardAsImage(cardRef.current, 'my-card.png')
 *        notify('Card downloaded successfully', 'success')
 *      } catch (error) {
 *        notify('Export failed', 'error')
 *      }
 *    }
 * 
 * 5. Add a button to trigger the export:
 *    <button onClick={handleExport} disabled={isExporting}>
 *      {isExporting ? (
 *        <>
 *          <Loader2 className="h-4 w-4 animate-spin" />
 *          Rendering...
 *        </>
 *      ) : (
 *        <>
 *          <Download className="h-4 w-4" />
 *          Download Card
 *        </>
 *      )}
 *    </button>
 * 
 * Features:
 * 
 * - **CORS-Safe Image Inlining**: Fetches all images as blobs and converts them to data: URLs
 *   before capturing, preventing blank images in Supabase Storage URLs or cross-origin images.
 * 
 * - **Font & Layout Readiness**: Waits for document.fonts.ready to ensure Unbounded and Inter
 *   fonts render accurately. Temporarily removes layout constraints (line-clamp, overflow, max-height)
 *   to show full content (bios, gig lists, etc).
 * 
 * - **Clean UI Filtering**: Excludes interactive buttons/toolbars by filtering elements with
 *   data-export-ignore="true" attribute. Mark buttons inside cards that should not be exported.
 * 
 * - **High-DPI Rendering**: Renders at 3x pixel ratio for sharp, pixel-accurate output on
 *   any device, with dark obsidian glass styling preserved (#0D0E12 background).
 * 
 * Example Usage in a Card Component:
 * 
 * ```jsx
 * import { useRef, useState } from 'react'
 * import { Download, Loader2 } from 'lucide-react'
 * import GlassCard from '../../components/GlassCard'
 * import { exportCardAsImage } from '../../lib/exportCardAsImage'
 * import { useToast } from '../../context/ToastContext'
 * 
 * export default function MyCard() {
 *   const cardRef = useRef(null)
 *   const [isExporting, setIsExporting] = useState(false)
 *   const { notify } = useToast()
 * 
 *   const handleExportCard = async () => {
 *     if (!cardRef.current) return
 *     setIsExporting(true)
 *     try {
 *       await exportCardAsImage(cardRef.current, 'my-card.png')
 *       notify('Card downloaded successfully', 'success')
 *     } catch (error) {
 *       notify('Failed to export card. Please try again.', 'error')
 *     } finally {
 *       setIsExporting(false)
 *     }
 *   }
 * 
 *   return (
 *     <>
 *       <button onClick={handleExportCard} disabled={isExporting}>
 *         {isExporting ? (
 *           <>
 *             <Loader2 className="h-4 w-4 animate-spin" />
 *             Rendering...
 *           </>
 *         ) : (
 *           <>
 *             <Download className="h-4 w-4" />
 *             Download Card
 *           </>
 *         )}
 *       </button>
 * 
 *       <GlassCard ref={cardRef} className="...">
 *         {/* Card content */}
 *       </GlassCard>
 *     </>
 *   )
 * }
 * ```
 * 
 * Integration Checklist:
 * 
 * ✓ My Card Snapshot (`/overview/card-snapshot`):
 *   - Export the full profile card with avatar, verified badge, role/location, full bio
 *   - Shows avatar/initials, display name, tagline, location, bio
 *   - Includes social media icons
 *   - Share link section marked with data-export-ignore
 * 
 * ✓ Media Kit & Press (`/media/press-kit`):
 *   - Export the press kit preview with artist info, photos, stats, featured mixes
 *   - Shows display name, location, tagline, bios, highlights/stats
 *   - Includes press photos in proper layout
 *   - Shows featured mixes (for DJs) and social links
 * 
 * ✓ Gig Guides (`/booking/gig-guide`):
 *   - Export the gig guide card with event dates, venues, cities
 *   - Shows flyer/header artwork, artist photo positioning
 *   - Displays all selected gigs with branding and watermark
 *   - Both PDF and PNG export available
 *   - Built by renderGigGuideCanvas (gigGuideExport.js) on a native 1080px canvas: the artist photo
 *     (pan, zoom, opacity) and gradient overlay are drawn directly, then html2canvas captures only the
 *     transparent foreground (logo, text, gig list, watermark) and composites it on top. PDF and PNG share this output
 * 
 * Technical Implementation:
 * 
 * The utility uses html-to-image library which leverages:
 * - html2canvas for DOM rendering
 * - File API for image conversion
 * - Fetch API for CORS-safe image loading
 * - FileReader API for data URL conversion
 * 
 * Performance notes:
 * - Rendering at 3x pixel ratio with many images can take 2-5 seconds
 * - Use Loading spinner/state to show progress
 * - Consider adding error boundaries for production use
 */

export { exportCardAsImage } from './exportCardAsImage'
