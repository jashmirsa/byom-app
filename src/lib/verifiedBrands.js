import { supabase } from './supabase'

export const BRAND_LOGO_BUCKET = 'brand-logos'
const TABLE = 'verified_brands'

// Stored category values. Keep in sync with the check constraint in migration_7_verified_brands.sql.
export const BRAND_CATEGORY_OPTIONS = [
  'Festival Promoter',
  'Streaming & Entertainment',
  'Alcohol & Beverage',
  'Fashion & Streetwear',
  'Tech & Gaming',
  'Hospitality & Nightlife',
]

// Filter pills map to a stored category (null means no category filter).
export const CATEGORY_FILTERS = [
  { label: 'All', category: null },
  { label: 'Festival Promoters', category: 'Festival Promoter' },
  { label: 'Streaming & Media', category: 'Streaming & Entertainment' },
  { label: 'Beverage & Lifestyle', category: 'Alcohol & Beverage' },
  { label: 'Fashion', category: 'Fashion & Streetwear' },
  { label: 'Nightlife & Venues', category: 'Hospitality & Nightlife' },
  { label: 'Tech & Gaming', category: 'Tech & Gaming' },
]

export const OPPORTUNITY_OPTIONS = [
  { value: 'dj_booking', label: 'DJ Bookings' },
  { value: 'brand_deal', label: 'Brand Deals / Influencers' },
]

export const LOGO_BACKGROUND_OPTIONS = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
]

export const LOGO_MAX_BYTES = 2 * 1024 * 1024
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']

// Maps a database row (snake_case) to the app shape (camelCase).
export function rowToBrand(row) {
  return {
    id: row.id,
    name: row.name ?? '',
    logoUrl: row.logo_url ?? '',
    logoBackground: row.logo_background ?? 'dark',
    category: row.category ?? '',
    opportunityType: row.opportunity_type ?? 'brand_deal',
    regionCity: row.region_city ?? '',
    contactName: row.contact_name ?? '',
    contactRole: row.contact_role ?? '',
    contactEmail: row.contact_email ?? '',
    contactPhone: row.contact_phone ?? '',
    instagramHandle: row.instagram_handle ?? '',
    websiteUrl: row.website_url ?? '',
    pitchNote: row.pitch_note ?? '',
    isVerified: Boolean(row.is_verified),
    isFeatured: Boolean(row.is_featured),
    isActive: Boolean(row.is_active),
  }
}

export function brandToRow(brand) {
  return {
    id: brand.id,
    name: brand.name.trim(),
    logo_url: brand.logoUrl || null,
    logo_background: brand.logoBackground,
    category: brand.category,
    opportunity_type: brand.opportunityType,
    region_city: brand.regionCity.trim(),
    contact_name: brand.contactName.trim() || null,
    contact_role: brand.contactRole.trim() || null,
    contact_email: brand.contactEmail.trim() || null,
    contact_phone: brand.contactPhone.trim() || null,
    instagram_handle: brand.instagramHandle.trim() || null,
    website_url: brand.websiteUrl.trim() || null,
    pitch_note: brand.pitchNote.trim() || null,
    is_verified: brand.isVerified,
    is_featured: brand.isFeatured,
    is_active: brand.isActive,
  }
}

// Non-admins only receive active rows; RLS enforces this on the server.
export async function fetchVerifiedBrands() {
  const { data, error } = await supabase
    .from(TABLE)
    .select('*')
    .order('is_featured', { ascending: false })
    .order('name', { ascending: true })
  if (error) throw error
  return (data ?? []).map(rowToBrand)
}

export async function saveVerifiedBrand(brand) {
  const { error } = await supabase.from(TABLE).upsert(brandToRow(brand))
  if (error) throw error
}

export async function deleteVerifiedBrand(id) {
  const { error } = await supabase.from(TABLE).delete().eq('id', id)
  if (error) throw error
}

// Uploads a logo to the brand-logos bucket and returns a cache-busted public URL.
export async function uploadBrandLogo(file, brandId) {
  const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/svg+xml': 'svg' }[file.type]
  if (!extension) throw new Error('Logo must be a PNG, JPG, WebP or SVG file.')
  if (file.size > LOGO_MAX_BYTES) throw new Error('Logo must be 2 MB or smaller.')

  const path = `${brandId}/logo.${extension}`
  const { error } = await supabase.storage
    .from(BRAND_LOGO_BUCKET)
    .upload(path, file, { upsert: true, contentType: file.type, cacheControl: '3600' })
  if (error) throw error

  const { data } = supabase.storage.from(BRAND_LOGO_BUCKET).getPublicUrl(path)
  return `${data.publicUrl}?t=${Date.now()}`
}

// Maps a directory entry to a Draft A Pitch template and recipient prefill.
export function pitchTypeFor(brand) {
  if (brand.opportunityType === 'brand_deal') return 'brand'
  return brand.category === 'Festival Promoter' ? 'festival' : 'venue'
}

export function matchesBrandSearch(brand, query) {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  return [brand.name, brand.regionCity, brand.contactName, brand.contactRole, brand.category]
    .some((value) => value.toLowerCase().includes(needle))
}
