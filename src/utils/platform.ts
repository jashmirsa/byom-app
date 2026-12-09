import { Capacitor } from '@capacitor/core'

export type AppPlatform = 'windows-desktop' | 'android-app' | 'web'

type CapacitorBridge = {
  isNativePlatform?: () => boolean
  getPlatform?: () => string
}

type PlatformWindow = Window & {
  byomDesktop?: { platform?: string }
  electronAPI?: { isElectron?: boolean }
  Capacitor?: CapacitorBridge
}

const runtime = typeof window === 'undefined' ? undefined : window as PlatformWindow
const capacitor = runtime?.Capacitor ?? Capacitor
const electronUserAgent = typeof navigator !== 'undefined' && navigator.userAgent.toLowerCase().includes('electron')
const isElectronRuntime = Boolean(
  runtime?.electronAPI?.isElectron
  || runtime?.byomDesktop?.platform === 'windows-desktop'
  || electronUserAgent,
)

export const platform: AppPlatform = isElectronRuntime
  ? 'windows-desktop'
  : capacitor?.isNativePlatform?.() && capacitor.getPlatform?.() === 'android'
    ? 'android-app'
    : 'web'

export const isDesktopApp = platform === 'windows-desktop'
export const isMobileApp = platform === 'android-app'
export const isNativeApp = isDesktopApp || isMobileApp
