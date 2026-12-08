import { useAppConfig } from '../context/AppConfigContext'

// Global logo (admin override or bundled default). `height` is the base size in px before the admin logo scale.
export default function BrandLogo({ height = 36, className = '' }) {
  const { logoSrc, logoScale, siteName } = useAppConfig()
  return (
    <img
      src={logoSrc}
      alt={siteName}
      style={{ height: (height * logoScale) / 100, width: 'auto' }}
      className={`max-w-full object-contain ${className}`}
    />
  )
}
