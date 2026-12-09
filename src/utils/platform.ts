export type AppPlatform = 'windows-desktop' | 'android-app' | 'web'

type CapacitorBridge = {
  isNativePlatform?: () => boolean
  getPlatform?: () => string
}

type PlatformWindow = Window & {
  byomDesktop?: { platform?: string }
  Capacitor?: CapacitorBridge
}

const runtime = typeof window === 'undefined' ? undefined : window as PlatformWindow
const capacitor = runtime?.Capacitor

export const platform: AppPlatform = runtime?.byomDesktop?.platform === 'windows-desktop'
  ? 'windows-desktop'
  : capacitor?.isNativePlatform?.() && capacitor.getPlatform?.() === 'android'
    ? 'android-app'
    : 'web'

export const isDesktopApp = platform === 'windows-desktop'
export const isMobileApp = platform === 'android-app'
export const isNativeApp = isDesktopApp || isMobileApp
