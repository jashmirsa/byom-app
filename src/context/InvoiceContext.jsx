import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { addDays, startOfToday, toIsoDate } from '../lib/format'
import { BANKING_FIELDS, BUILT_IN_TEMPLATES, EMPTY_DETAILS, EMPTY_TEMPLATE, buildInvoiceRecord, createId, formatInvoiceNumber, pickFields } from '../lib/invoices'
import { supabase } from '../lib/supabase'
import { createDebouncer, isDataUrl, logError, newId, WRITE_DELAY } from '../lib/sync'
import { uploadMediaFile } from '../lib/storage'
import { errorMessage, persistRows } from '../lib/persistRows'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'

const InvoiceContext = createContext(null)

const DEFAULT_SETTINGS = {
  details: EMPTY_DETAILS,
  templates: BUILT_IN_TEMPLATES,
  defaultTemplateId: BUILT_IN_TEMPLATES[0].id,
  nextNumber: 1,
}

const INVOICE_SETTING_KEYS = ['businessName', 'address', 'city', 'cell', 'email', 'website', 'vatNumber', 'paymentNotes', 'footerTerms', 'dueDays']
const BANKING_DETAIL_KEYS = ['bankName', 'accountHolder', 'accountNumber', 'accountType', 'branchCode', 'referenceFormat']

function pickKeys(source, keys) {
  return Object.fromEntries(keys.filter((key) => source?.[key] !== undefined).map((key) => [key, source[key]]))
}

// Details and banking come from their own profile columns. Templates and numbering stay in card_settings.
// Legacy details inside card_settings are used only until the columns are first saved.
function settingsFromProfile(profile) {
  const saved = profile?.card_settings?.invoices ?? {}
  const hasTemplates = Array.isArray(saved.templates)
  return {
    details: {
      ...EMPTY_DETAILS,
      ...saved.details,
      ...pickKeys(profile?.invoice_settings, INVOICE_SETTING_KEYS),
      ...pickKeys(profile?.banking_details, BANKING_DETAIL_KEYS),
      logoDataUrl: profile?.invoice_settings?.logoUrl ?? saved.details?.logoDataUrl ?? '',
    },
    templates: hasTemplates ? saved.templates : DEFAULT_SETTINGS.templates,
    defaultTemplateId: saved.defaultTemplateId ?? (hasTemplates ? saved.templates[0]?.id : null) ?? DEFAULT_SETTINGS.defaultTemplateId,
    nextNumber: Number.isInteger(saved.nextNumber) ? saved.nextNumber : 1,
  }
}

function invoiceToRow(ownerId, invoice) {
  return {
    id: invoice.id,
    owner_id: ownerId,
    invoice_number: invoice.number,
    subject: invoice.subject,
    client_name: invoice.client?.name ?? '',
    client_company: invoice.client?.company ?? '',
    client_email: invoice.client?.email ?? '',
    client_address: invoice.client?.address ?? '',
    issue_date: invoice.issueDate || null,
    due_date: invoice.dueDate || null,
    currency: invoice.currency,
    status: invoice.status,
    template: invoice.templateId ?? '',
    line_items: invoice.lineItems ?? [],
    subtotal: invoice.subtotal ?? 0,
    total: invoice.total ?? 0,
    banking_details: invoice.banking ?? {},
    notes: invoice.notes ?? '',
    record: invoice,
  }
}

export function InvoiceProvider({ children }) {
  const { currentUser } = useAuth()
  const { notify } = useToast()
  const userId = currentUser?.id ?? null
  const [settings, setSettingsState] = useState(DEFAULT_SETTINGS)
  const [invoices, setInvoices] = useState([])
  // Last saved business details and banking; the Save Changes button compares against this.
  const [savedDetails, setSavedDetails] = useState(EMPTY_DETAILS)
  const settingsRef = useRef(settings)
  const invoicesRef = useRef(invoices)
  const userIdRef = useRef(userId)
  // Stays null until the saved settings load, so defaults can never overwrite them.
  const loadedSettingsRef = useRef(null)
  const scheduleSettingsSave = useMemo(() => createDebouncer(WRITE_DELAY), [])

  // Updates the settings state and the ref together, so back-to-back changes never read a stale value.
  const setSettings = useCallback((change) => {
    const next = typeof change === 'function' ? change(settingsRef.current) : change
    settingsRef.current = next
    setSettingsState(next)
  }, [])

  useEffect(() => {
    userIdRef.current = userId
    if (!userId) {
      loadedSettingsRef.current = null
      invoicesRef.current = []
      setSettings(DEFAULT_SETTINGS)
      setSavedDetails(EMPTY_DETAILS)
      setInvoices([])
      return undefined
    }
    let cancelled = false
    Promise.all([
      supabase.from('profiles').select('card_settings, invoice_settings, banking_details').eq('id', userId).maybeSingle(),
      supabase.from('invoices').select('record').eq('owner_id', userId).order('created_at', { ascending: false }),
    ]).then(([profileResult, invoiceResult]) => {
      if (cancelled) return
      const failure = profileResult.error || invoiceResult.error
      if (failure) {
        logError('load invoices', failure)
        notify(`Could not load invoices: ${errorMessage(failure)}`, 'error')
        return
      }
      const nextSettings = settingsFromProfile(profileResult.data)
      const nextInvoices = (invoiceResult.data ?? []).map((row) => row.record)
      loadedSettingsRef.current = nextSettings
      invoicesRef.current = nextInvoices
      setSettings(nextSettings)
      setSavedDetails(nextSettings.details)
      setInvoices(nextInvoices)
    })
    return () => {
      cancelled = true
    }
  }, [userId, notify, setSettings])

  // Writes invoice settings into profiles.card_settings, keeping the other keys in that column.
  const saveSettings = useCallback(async (nextSettings) => {
    const ownerId = userIdRef.current
    if (!ownerId) return { ok: false, error: 'Sign in to save settings.' }
    const { data, error: readError } = await supabase
      .from('profiles')
      .select('card_settings')
      .eq('id', ownerId)
      .maybeSingle()
    if (readError) return { ok: false, error: errorMessage(readError) }
    const savedInvoices = data?.card_settings?.invoices ?? {}
    const invoices = {
      ...savedInvoices,
      templates: nextSettings.templates,
      defaultTemplateId: nextSettings.defaultTemplateId,
      nextNumber: nextSettings.nextNumber,
    }
    const cardSettings = { ...(data?.card_settings ?? {}), invoices }
    const { error } = await supabase.from('profiles').update({ card_settings: cardSettings }).eq('id', ownerId)
    if (error) {
      logError('save invoice settings', error)
      return { ok: false, error: errorMessage(error) }
    }
    return { ok: true }
  }, [])

  // Debounced autosave for templates and numbering only. Business details save through saveDetails.
  const { templates, defaultTemplateId, nextNumber } = settings
  useEffect(() => {
    const loaded = loadedSettingsRef.current
    if (!userId || !loaded) return
    if (templates === loaded.templates && defaultTemplateId === loaded.defaultTemplateId && nextNumber === loaded.nextNumber) return
    scheduleSettingsSave(async () => {
      const snapshot = settingsRef.current
      const result = await saveSettings(snapshot)
      if (!result.ok) {
        notify(`Invoice settings not saved: ${result.error}`, 'error')
        return
      }
      loadedSettingsRef.current = snapshot
    })
  }, [templates, defaultTemplateId, nextNumber, userId, scheduleSettingsSave, saveSettings, notify])

  const detailsDirty = JSON.stringify(settings.details) !== JSON.stringify(savedDetails)

  // Uploads a new logo to byom-media, then writes business details and banking to their profile columns.
  const saveDetails = useCallback(async () => {
    const ownerId = userIdRef.current || (await supabase.auth.getUser()).data?.user?.id
    if (!ownerId) return { ok: false, error: 'Sign in to save your invoice details.' }
    const current = settingsRef.current.details
    let logoUrl = current.logoDataUrl || ''
    if (isDataUrl(logoUrl)) {
      try {
        logoUrl = await uploadMediaFile(logoUrl, `${ownerId}/invoice-logo.png`, { maxDimension: 400 })
      } catch (error) {
        logError('upload invoice logo', error)
        return { ok: false, error: `Logo upload failed: ${errorMessage(error)}` }
      }
    }
    const { error } = await supabase
      .from('profiles')
      .update({
        invoice_settings: { ...pickKeys(current, INVOICE_SETTING_KEYS), logoUrl },
        banking_details: pickKeys(current, BANKING_DETAIL_KEYS),
      })
      .eq('id', ownerId)
      .select()
      .single()
    if (error) {
      logError('save invoice details', error)
      return { ok: false, error: errorMessage(error) }
    }
    setSettings((state) => ({ ...state, details: { ...state.details, logoDataUrl: logoUrl } }))
    setSavedDetails({ ...current, logoDataUrl: logoUrl })
    return { ok: true }
  }, [setSettings])

  // Saves the invoice list through persistRows. Resolves with the confirmed rows or an error.
  const commitInvoices = useCallback(async (next) => {
    const prev = invoicesRef.current
    const ownerId = userIdRef.current
    if (!ownerId) return { ok: false, error: 'Sign in to save invoices.' }
    const result = await persistRows({
      table: 'invoices',
      ownerId,
      prev,
      next,
      toRow: invoiceToRow,
      fromRow: (row) => row.record,
    })
    if (result.error) {
      logError('save invoices', result.error)
      return { ok: false, error: errorMessage(result.error) }
    }
    invoicesRef.current = result.items
    setInvoices(result.items)
    return { ok: true, invoices: result.items }
  }, [])

  const updateDetails = useCallback((patch) => {
    setSettings((current) => ({ ...current, details: { ...current.details, ...patch } }))
  }, [setSettings])

  const createTemplate = useCallback((fields) => {
    const template = { ...EMPTY_TEMPLATE, ...fields, id: createId('tpl'), builtIn: false }
    setSettings((current) => ({ ...current, templates: [...current.templates, template] }))
    return template
  }, [setSettings])

  const updateTemplate = useCallback((id, fields) => {
    setSettings((current) => ({
      ...current,
      templates: current.templates.map((template) => (template.id === id ? { ...template, ...fields } : template)),
    }))
  }, [setSettings])

  const duplicateTemplate = useCallback(
    (id) => {
      const source = settings.templates.find((template) => template.id === id)
      if (!source) return null
      const copy = { ...source, id: createId('tpl'), name: `${source.name} Copy`, builtIn: false }
      setSettings((current) => ({ ...current, templates: [...current.templates, copy] }))
      return copy
    },
    [settings.templates, setSettings],
  )

  // Built-in templates are protected from deletion; they can still be edited or duplicated.
  const deleteTemplate = useCallback((id) => {
    setSettings((current) => {
      const target = current.templates.find((template) => template.id === id)
      if (!target || target.builtIn) return current
      const templates = current.templates.filter((template) => template.id !== id)
      const defaultTemplateId =
        current.defaultTemplateId === id ? (templates[0]?.id ?? null) : current.defaultTemplateId
      return { ...current, templates, defaultTemplateId }
    })
  }, [setSettings])

  const setDefaultTemplate = useCallback((id) => {
    setSettings((current) => ({ ...current, defaultTemplateId: id }))
  }, [setSettings])

  // Each invoice action resolves only after the database confirms the row.
  const addInvoice = useCallback(
    async (form) => {
      const record = buildInvoiceRecord(form, {
        id: newId(),
        number: formatInvoiceNumber(settingsRef.current.nextNumber),
        createdAt: new Date().toISOString(),
      })
      const result = await commitInvoices([record, ...invoicesRef.current])
      if (!result.ok) return result
      setSettings((current) => ({ ...current, nextNumber: current.nextNumber + 1 }))
      return { ok: true, record }
    },
    [commitInvoices, setSettings],
  )

  // Replaces a saved invoice in place, keeping its number and creation time.
  const updateInvoice = useCallback(
    async (id, form) => {
      const existing = invoicesRef.current.find((invoice) => invoice.id === id)
      if (!existing) return { ok: false, error: 'Invoice not found.' }
      const record = buildInvoiceRecord(form, { id, number: existing.number, createdAt: existing.createdAt })
      const result = await commitInvoices(invoicesRef.current.map((invoice) => (invoice.id === id ? record : invoice)))
      return result.ok ? { ok: true, record } : result
    },
    [commitInvoices],
  )

  // Creates a pending invoice pre-filled from a gig. Returns the existing invoice if the gig already has one.
  const createInvoiceFromGig = useCallback(
    async (gig) => {
      const existing = invoicesRef.current.find((invoice) => invoice.gigId === gig.id)
      if (existing) return { ok: true, record: existing }
      const today = startOfToday()
      return addInvoice({
        templateId: settings.defaultTemplateId ?? settings.templates[0]?.id,
        gigId: gig.id,
        subject: gig.eventName || gig.venue || '',
        status: 'Pending',
        currency: gig.currency || 'ZAR',
        issueDate: toIsoDate(today),
        dueDate: toIsoDate(addDays(today, Number(settings.details.dueDays) || 14)),
        client: {
          name: gig.promoterName || gig.venue || '',
          company: gig.venue || '',
          email: gig.promoterEmail || '',
          address: gig.city || '',
        },
        lineItems: [
          { id: createId('line'), description: `${gig.eventName} performance`, qty: 1, unitPrice: gig.fee || '' },
        ],
        taxPercent: 0,
        discount: 0,
        includeBanking: true,
        banking: pickFields(settings.details, BANKING_FIELDS),
        notes: '',
      })
    },
    [settings, addInvoice],
  )

  const setInvoiceStatus = useCallback(
    (id, status) => {
      return commitInvoices(invoicesRef.current.map((invoice) => (invoice.id === id ? { ...invoice, status } : invoice)))
    },
    [commitInvoices],
  )

  const deleteInvoice = useCallback(
    (id) => {
      return commitInvoices(invoicesRef.current.filter((invoice) => invoice.id !== id))
    },
    [commitInvoices],
  )

  const value = useMemo(
    () => ({
      details: settings.details,
      detailsDirty,
      saveDetails,
      templates: settings.templates,
      defaultTemplateId: settings.defaultTemplateId,
      invoices,
      nextNumber: settings.nextNumber,
      updateDetails,
      createTemplate,
      updateTemplate,
      duplicateTemplate,
      deleteTemplate,
      setDefaultTemplate,
      addInvoice,
      updateInvoice,
      createInvoiceFromGig,
      setInvoiceStatus,
      deleteInvoice,
    }),
    [
      settings,
      invoices,
      detailsDirty,
      saveDetails,
      updateDetails,
      createTemplate,
      updateTemplate,
      duplicateTemplate,
      deleteTemplate,
      setDefaultTemplate,
      addInvoice,
      updateInvoice,
      createInvoiceFromGig,
      setInvoiceStatus,
      deleteInvoice,
    ],
  )

  return <InvoiceContext.Provider value={value}>{children}</InvoiceContext.Provider>
}

export function useInvoices() {
  const context = useContext(InvoiceContext)
  if (!context) throw new Error('useInvoices must be used inside InvoiceProvider')
  return context
}
