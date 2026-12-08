import { DEFAULT_LINKS, normalizeSlug } from './brandKit'

export const ADMIN_CARD_SECTIONS = {
  inquiryForm: 'Official inquiry form',
  platformLinks: 'Platform links',
  supportContact: 'Support & partnership contact',
}

export function createDefaultAdminCard() {
  return {
    displayName: 'Admin',
    slug: 'byom',
    location: '',
    tagline: 'Official Platform & Management Hub • Powered by Pianoland',
    bio: 'The official B.Y.O.M card for platform announcements, partnerships and creator support.',
    contactEmail: 'admin@pianoland.co.za',
    profilePicture: '',
    coverPhoto: '',
    links: { ...DEFAULT_LINKS },
    verified: true,
    cardVisible: true,
    sections: { inquiryForm: true, platformLinks: true, supportContact: true },
  }
}

// Fills in any fields missing from older saved data.
export function mergeAdminCard(saved) {
  const base = createDefaultAdminCard()
  if (!saved || typeof saved !== 'object') return base
  return {
    ...base,
    ...saved,
    links: { ...base.links, ...saved.links },
    sections: { ...base.sections, ...saved.sections },
  }
}

export function normalizeAdminSlug(value) {
  return normalizeSlug(value) || 'byom'
}

// Maps the unified admin profile onto the public card record stored in platform_settings.
export function toPublicAdminCard(profile) {
  return {
    displayName: profile.displayName,
    slug: normalizeAdminSlug(profile.username),
    tagline: profile.tagline,
    bio: profile.bio,
    location: profile.location,
    contactEmail: profile.email,
    profilePicture: profile.avatarUrl,
    coverPhoto: profile.coverUrl,
    links: { ...profile.links },
    verified: profile.verified,
    cardVisible: profile.cardVisible,
    sections: { ...profile.sections },
  }
}

// Adapts the admin card into the owner shape used by CardProfile and InquiryForm.
// Only admin card data is read here, so no personal account data reaches the public official card.
export function toAdminCardOwner(card) {
  return {
    accountType: null,
    isVerified: card.verified,
    brandKit: {
      displayName: card.displayName,
      username: card.slug,
      tagline: card.tagline,
      bio: card.bio,
      location: card.location,
      bookingEmail: card.contactEmail,
      defaultCurrency: 'ZAR',
      profilePicture: card.profilePicture,
      coverPhoto: card.coverPhoto,
      logo: '',
      links: card.links,
    },
    cardVisibility: {
      upcomingGigs: false,
      featuredMixes: false,
      pressKit: false,
      socialLinks: card.sections.platformLinks,
      bookingForm: card.sections.inquiryForm,
      pressKitDownload: false,
      rateCardDownload: false,
    },
  }
}
