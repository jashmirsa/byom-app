import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/inter'
import '@fontsource/unbounded/400.css'
import '@fontsource/unbounded/500.css'
import '@fontsource/unbounded/600.css'
import '@fontsource/unbounded/700.css'
import './index.css'
import App from './App.jsx'
import { AccountProvider } from './context/AccountContext.jsx'
import { AdminProvider } from './context/AdminContext.jsx'
import { AdminProfileProvider } from './context/AdminProfileContext.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { BookingProvider } from './context/BookingContext.jsx'
import { InvoiceProvider } from './context/InvoiceContext.jsx'
import { MediaProvider } from './context/MediaContext.jsx'
import { NetworkingProvider } from './context/NetworkingContext.jsx'
import { NotificationsProvider } from './context/NotificationsContext.jsx'
import { ToastProvider } from './context/ToastContext.jsx'
import { NavigationOrderProvider } from './context/NavigationOrderContext.jsx'
import { AppConfigProvider } from './context/AppConfigContext.jsx'
import { DjPluginProvider } from './context/DjPluginContext.jsx'
import { DjEngineProvider } from './context/DjEngineContext.jsx'
import { DesktopPluginProvider } from './context/DesktopPluginContext.jsx'
import AppUpdateToast from './components/AppUpdateToast'

function DesktopWindowChrome() {
  if (typeof window === 'undefined' || !window.electronAPI?.isElectron) return null
  return <>
    <div aria-hidden="true" className="h-9 shrink-0" />
    <div aria-hidden="true" className="fixed inset-x-0 top-0 z-[60] h-9 border-b border-white/[0.06] bg-[#09090b]" style={{ WebkitAppRegion: 'drag' }} />
  </>
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <DesktopWindowChrome />
      <AuthProvider>
        <DjPluginProvider>
          <DjEngineProvider>
        <AccountProvider>
          <AdminProfileProvider>
          <AdminProvider>
            <ToastProvider>
              <AppConfigProvider>
              <NavigationOrderProvider>
              <BookingProvider>
                <InvoiceProvider>
                  <MediaProvider>
                    <NetworkingProvider>
                      <NotificationsProvider>
                        <DesktopPluginProvider>
                        <App />
                        <AppUpdateToast />
                        </DesktopPluginProvider>
                      </NotificationsProvider>
                    </NetworkingProvider>
                  </MediaProvider>
                </InvoiceProvider>
              </BookingProvider>
              </NavigationOrderProvider>
              </AppConfigProvider>
            </ToastProvider>
          </AdminProvider>
          </AdminProfileProvider>
        </AccountProvider>
                </DjEngineProvider>
        </DjPluginProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)

