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

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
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
                        <App />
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

