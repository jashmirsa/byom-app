import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import AppShell from './components/AppShell'
import DjOnlyGate from './components/DjOnlyGate'
import GlobalBackButton, { BackButtonSlotProvider } from './components/GlobalBackButton'
import { SECTIONS } from './data/navigation'
import PlaceholderPage from './pages/PlaceholderPage'
import NotFound from './pages/NotFound'
import Home from './pages/overview/Home'
import MyCardSnapshot from './pages/overview/MyCardSnapshot'
import QuickActions from './pages/overview/QuickActions'
import ImportantLinks from './pages/overview/ImportantLinks'
import MyGigs from './pages/booking/MyGigs'
import AddGig from './pages/booking/AddGig'
import VenuesDatabase from './pages/booking/VenuesDatabase'
import GigGuide from './pages/booking/GigGuide'
import AddGuestlist from './pages/guestlist/AddGuestlist'
import GuestlistBroadcast from './pages/guestlist/GuestlistBroadcast'
import GuestlistPassStyle from './pages/guestlist/GuestlistPassStyle'
import TicketBroHome from './pages/ticketbro/TicketBroHome'
import TicketBroRoutes from './pages/ticketbro/TicketBroRoutes'
import DjPrep from './pages/dj/DjPrep'
import BuildRider from './pages/rider/BuildRider'
import AllRiders from './pages/rider/AllRiders'
import CreateInvoice from './pages/invoices/CreateInvoice'
import MyInvoices from './pages/invoices/MyInvoices'
import InvoiceTemplates from './pages/invoices/InvoiceTemplates'
import InvoiceDetails from './pages/invoices/InvoiceDetails'
import ProfileBuilder from './pages/media/ProfileBuilder'
import UploadPress from './pages/media/UploadPress'
import UploadMixes from './pages/media/UploadMixes'
import RateCard from './pages/media/RateCard'
import FindVenues from './pages/networking/FindVenues'
import SocialTools from './pages/networking/SocialTools'
import VerifiedBrands from './pages/networking/VerifiedBrands'
import DraftPitch from './pages/networking/DraftPitch'
import AppSettings from './pages/account/AppSettings'
import ActiveCampaigns from './pages/campaigns/ActiveCampaigns'
import Deliverables from './pages/campaigns/Deliverables'
import BrandContacts from './pages/campaigns/BrandContacts'
import BookingInbox from './pages/notifications/BookingInbox'
import SystemUpdates from './pages/notifications/SystemUpdates'
import PublicCard from './pages/card/PublicCard'
import PublicGallery from './pages/card/PublicGallery'
import PublicEpk from './pages/card/PublicEpk'
import PublicEventPage from './pages/ticketbro/public/PublicEventPage'
import PublicPassPage from './pages/ticketbro/public/PublicPassPage'
import OrderReturnPage from './pages/ticketbro/public/OrderReturnPage'
import Login from './pages/auth/Login'
import SignUp from './pages/auth/SignUp'
import ResetPassword from './pages/auth/ResetPassword'
import UserManagement from './pages/admin/UserManagement'
import CreateUser from './pages/admin/CreateUser'
import Broadcast from './pages/admin/Broadcast'
import AppStudio from './pages/admin/AppStudio'
import AdminHome from './pages/admin/AdminHome'
import AdminProfile from './pages/admin/AdminProfile'
import MenuManager from './pages/admin/MenuManager'
import Plugins from './pages/admin/Plugins'
import PluginHost from './pages/plugins/PluginHost'
import PluginHub from './pages/plugins/PluginHub'
import HomepageStudio from './pages/admin/HomepageStudio'
import SocialHub from './pages/social/SocialHub'
import CustomPageView from './pages/custom/CustomPageView'
import FeatureGate from './components/FeatureGate'
import HelpGuideTab from './pages/help/HelpGuideTab'
import RequireAuth from './components/RequireAuth'
import { AdminOnly, PersonalOnly } from './components/AdminOnly'
import LandingPage from './pages/LandingPage'
import CommandCenter from './pages/CommandCenter'
import CommandCenterGate from './components/CommandCenterGate'
import DownloadApp from './pages/DownloadApp'
import PluginStore from './pages/store/PluginStore'
import { BUILDER_PATH } from './lib/profileBuilder'

// Old My Card and Brand Kit URLs now open the builder. Query string and hash are kept, so ?section= still works.
function LegacyBuilderRedirect({ defaultSection = 'identity' }) {
  const { search, hash } = useLocation()
  const params = new URLSearchParams(search)
  if (!params.get('section')) params.set('section', defaultSection)
  return <Navigate to={`${BUILDER_PATH}?${params.toString()}${hash}`} replace />
}

const PAGE_COMPONENTS = {
  home: Home,
  'card-snapshot': MyCardSnapshot,
  'quick-actions': QuickActions,
  'important-links': ImportantLinks,
  'my-gigs': MyGigs,
  'add-gig': AddGig,
  'venues-db': VenuesDatabase,
  'gig-guide': GigGuide,
  'guestlist-manage': AddGuestlist,
  'guestlist-broadcast': GuestlistBroadcast,
  'guestlist-pass-style': GuestlistPassStyle,
  ticketbro: TicketBroHome,
  'dj-prep': DjPrep,
  'build-rider': BuildRider,
  'all-riders': AllRiders,
  'my-invoices': MyInvoices,
  'create-invoice': CreateInvoice,
  'invoice-templates': InvoiceTemplates,
  'invoice-details': InvoiceDetails,
  'press-kit': ProfileBuilder,
  'upload-press': UploadPress,
  'upload-mixes': UploadMixes,
  'rate-card': RateCard,
  'find-venues': FindVenues,
  'social-tools': SocialTools,
  'find-brands': VerifiedBrands,
  'draft-pitch': DraftPitch,
  'help-guides': HelpGuideTab,
  'app-settings': AppSettings,
  'active-campaigns': ActiveCampaigns,
  'deliverables': Deliverables,
  'brand-contacts': BrandContacts,
  bookings: BookingInbox,
  'system-updates': SystemUpdates,
  'admin-users': UserManagement,
  'admin-create': CreateUser,
  'admin-broadcast': Broadcast,
  'admin-studio': AppStudio,
  'admin-home': AdminHome,
  'admin-profile': AdminProfile,
  'admin-menu': MenuManager,
  'admin-plugins': Plugins,
  'admin-brands': VerifiedBrands,
  'admin-homepage': HomepageStudio,
  'command-center': CommandCenter,
  'social-hub': SocialHub,
}

export default function App() {
  return (
    <BackButtonSlotProvider>
      <GlobalBackButton />
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/download" element={<DownloadApp />} />
      <Route path="/plugins" element={<PluginStore />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/card/byom" element={<PublicCard username="byom" />} />
      <Route path="/card/:username" element={<PublicCard />} />
      <Route path="/card/:username/gallery/:slug" element={<PublicGallery />} />
      <Route path="/epk/:username" element={<PublicEpk />} />
      <Route path="/e/:slug" element={<PublicEventPage />} />
      <Route path="/e/:slug/order/:orderId" element={<OrderReturnPage />} />
      <Route path="/t/:token" element={<PublicPassPage />} />
      <Route path="/pass/:token" element={<PublicPassPage />} />
      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route path="/admin/card" element={<Navigate to="/admin/profile" replace />} />
        <Route path="/plugins/hub" element={<PluginHub />} />
        <Route path="/plugins/install" element={<Navigate to="/plugins/hub" replace />} />
        <Route path="/plugins/my-plugins" element={<Navigate to="/plugins/hub" replace />} />
        <Route path="/plugins/:pluginId" element={<PluginHost />} />
        <Route path="/account/my-card" element={<LegacyBuilderRedirect />} />
        <Route path="/account/brand-kit" element={<LegacyBuilderRedirect />} />
        {SECTIONS.flatMap((section) =>
          section.pages.map((page) => {
            const Component = PAGE_COMPONENTS[page.id]
            const element = Component ? (
              <Component />
            ) : (
              <PlaceholderPage section={section} page={page} />
            )
            const guardedElement = page.id === 'command-center' ? (
              <CommandCenterGate>{element}</CommandCenterGate>
            ) : section.adminOnly ? (
              <AdminOnly>{element}</AdminOnly>
            ) : (
              <PersonalOnly allowAdminWorkspace={page.id === 'rate-card' || page.id === 'social-hub'}>
                <FeatureGate pageId={page.id}>{element}</FeatureGate>
              </PersonalOnly>
            )
            return (
              <Route
                key={page.path}
                path={page.path}
                element={
                  <DjOnlyGate page={page}>
                    {guardedElement}
                  </DjOnlyGate>
                }
              />
            )
          }),
        )}
        <Route path="/ticketbro/events/*" element={<TicketBroRoutes />} />
        <Route path="/custom/:slug" element={<AdminOnly><CustomPageView /></AdminOnly>} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
    </BackButtonSlotProvider>
  )
}

