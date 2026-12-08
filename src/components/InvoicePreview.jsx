import { formatInvoiceDate, formatInvoiceMoney, getEffectiveStatus, getInvoiceSubject, lineTotal, resolveReference } from '../lib/invoices'
import { startOfToday, toIsoDate } from '../lib/format'

const SURFACE = {
  dark: {
    wrap: 'border-white/10 bg-[#09090B] text-white',
    muted: 'text-zinc-400',
    rule: 'border-white/10',
    head: 'bg-white/[0.06] text-zinc-200',
    chip: 'border-white/20 text-zinc-200',
    bar: 'bg-white/20',
    strong: 'bg-white',
    card: 'rounded-xl bg-white/[0.04] backdrop-blur-md border border-white/10 px-3.5 py-2.5 max-w-sm',
    value: 'text-white',
  },
  light: {
    wrap: 'border-zinc-200 bg-white text-zinc-900',
    muted: 'text-zinc-500',
    rule: 'border-zinc-200',
    head: 'bg-zinc-100 text-zinc-700',
    chip: 'border-zinc-300 text-zinc-700',
    bar: 'bg-zinc-300',
    strong: 'bg-zinc-800',
    card: 'rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 max-w-sm',
    value: 'text-zinc-900',
  },
  mono: {
    wrap: 'border-black bg-white text-black',
    muted: 'text-zinc-600',
    rule: 'border-black',
    head: 'bg-black text-white',
    chip: 'border-black text-black',
    bar: 'bg-zinc-400',
    strong: 'bg-black',
    card: 'rounded-xl border border-black bg-white px-3.5 py-2.5 max-w-sm',
    value: 'text-black',
  },
}

// Business block and invoice title sit on opposite sides; centered stacks them.
const LAYOUTS = {
  left: { container: 'flex-col gap-4 sm:flex-row sm:justify-between', biz: 'items-start text-left', doc: 'items-start text-left sm:items-end sm:text-right' },
  right: { container: 'flex-col gap-4 sm:flex-row-reverse sm:justify-between', biz: 'items-start text-left sm:items-end sm:text-right', doc: 'items-start text-left' },
  center: { container: 'flex-col items-center text-center', biz: 'items-center text-center', doc: 'items-center text-center' },
}

export function InvoicePreview({ record, details, template }) {
  const surface = SURFACE[template.accent] ?? SURFACE.dark
  const layout = LAYOUTS[template.headerAlign] ?? LAYOUTS.left
  const status = getEffectiveStatus(record, toIsoDate(startOfToday()))
  const showBanking = record.showBanking && template.showBanking
  const showLogo = template.showLogo && details.logoDataUrl
  const footer = template.footerMessage || details.footerTerms
  const reference = resolveReference(details.referenceFormat, record.number, {
    clientName: record.client.name,
    artistName: details.businessName,
  })
  const businessDetails = [
    details.address,
    [details.city].filter(Boolean).join(', '),
    details.cell,
    details.email,
    details.website,
    template.showTax && details.vatNumber ? `VAT ${details.vatNumber}` : '',
  ].filter(Boolean)
  const money = (amount) => formatInvoiceMoney(amount, record.currency)

  return (
    <article aria-label="Invoice preview" className={`flex flex-col gap-6 rounded-2xl border p-6 md:p-8 ${surface.wrap}`}>
      <header className={`flex gap-6 ${layout.container}`}>
        <div className={`flex min-w-0 flex-col gap-1 bg-transparent ${layout.biz}`}>
          {showLogo && <img src={details.logoDataUrl} alt="" className="mb-2 max-h-11 max-w-[180px] bg-transparent object-contain" />}
          {details.businessName && <p className="font-display text-base font-semibold">{details.businessName}</p>}
          {businessDetails.map((line) => (
            <p key={line} className={`text-xs ${surface.muted}`}>
              {line}
            </p>
          ))}
        </div>
        <div className={`flex min-w-0 flex-col gap-1 ${layout.doc}`}>
          <p className="font-display text-2xl font-bold tracking-tight uppercase">Invoice</p>
          <p className="text-sm font-semibold">{record.number}</p>
          <p className={`text-sm ${surface.muted}`}>{getInvoiceSubject(record)}</p>
          <span className={`mt-1 w-fit rounded-full border px-2.5 py-0.5 text-[11px] ${surface.chip}`}>{status}</span>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 text-sm sm:grid-cols-2">
        <div className="flex flex-col gap-0.5">
          <p className={`mb-1 text-[11px] font-semibold tracking-wider uppercase ${surface.muted}`}>Bill to</p>
          <p className="font-semibold">{record.client.name || 'Client name'}</p>
          {record.client.company && <p className={surface.muted}>{record.client.company}</p>}
          {record.client.email && <p className={surface.muted}>{record.client.email}</p>}
          {record.client.address && <p className={surface.muted}>{record.client.address}</p>}
        </div>
        <dl className="flex flex-col gap-1.5">
          <div className="flex justify-between gap-4">
            <dt className={surface.muted}>Issue date</dt>
            <dd>{formatInvoiceDate(record.issueDate)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className={surface.muted}>Due date</dt>
            <dd>{formatInvoiceDate(record.dueDate)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className={surface.muted}>Currency</dt>
            <dd>{record.currency}</dd>
          </div>
        </dl>
      </div>

      {/* Mobile: stacked line-item cards */}
      <ul className="flex flex-col gap-2 sm:hidden" aria-label="Line items">
        {record.lineItems.map((item) => (
          <li key={item.id} className={`flex flex-col gap-2 rounded-xl border p-3 ${surface.rule}`}>
            <p className="text-sm font-medium break-words">{item.description}</p>
            <dl className="grid grid-cols-3 gap-2 text-xs">
              <div className="flex flex-col gap-0.5">
                <dt className={`uppercase tracking-wider ${surface.muted}`}>Qty</dt>
                <dd>{item.qty}</dd>
              </div>
              <div className="flex flex-col gap-0.5 text-right">
                <dt className={`uppercase tracking-wider ${surface.muted}`}>Unit</dt>
                <dd className="break-words">{money(item.unitPrice)}</dd>
              </div>
              <div className="flex flex-col gap-0.5 text-right">
                <dt className={`uppercase tracking-wider ${surface.muted}`}>Total</dt>
                <dd className="font-semibold break-words">{money(lineTotal(item))}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[420px] border-collapse text-sm">
          <thead>
            <tr className={surface.head}>
              <th scope="col" className="px-3 py-2 text-left text-[11px] font-semibold tracking-wider uppercase">
                Description
              </th>
              <th scope="col" className="px-3 py-2 text-right text-[11px] font-semibold tracking-wider uppercase">
                Qty
              </th>
              <th scope="col" className="px-3 py-2 text-right text-[11px] font-semibold tracking-wider uppercase">
                Unit price
              </th>
              <th scope="col" className="px-3 py-2 text-right text-[11px] font-semibold tracking-wider uppercase">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {record.lineItems.map((item) => (
              <tr key={item.id} className={`border-b ${surface.rule}`}>
                <td className="px-3 py-2.5">{item.description}</td>
                <td className="px-3 py-2.5 text-right">{item.qty}</td>
                <td className="px-3 py-2.5 text-right">{money(item.unitPrice)}</td>
                <td className="px-3 py-2.5 text-right">{money(lineTotal(item))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ml-auto flex w-full max-w-xs flex-col gap-1.5 text-sm">
        <div className="flex justify-between">
          <span className={surface.muted}>Subtotal</span>
          <span>{money(record.subtotal)}</span>
        </div>
        {record.discount > 0 && (
          <div className="flex justify-between">
            <span className={surface.muted}>Discount</span>
            <span>- {money(record.discount)}</span>
          </div>
        )}
        {record.taxPercent > 0 && (
          <div className="flex justify-between">
            <span className={surface.muted}>Tax ({record.taxPercent}%)</span>
            <span>{money(record.taxAmount)}</span>
          </div>
        )}
        <div className={`mt-1 flex items-baseline justify-between border-t pt-2 ${surface.rule}`}>
          <span className="text-xs font-semibold tracking-wider uppercase">Total</span>
          <span className="font-display text-lg font-bold">{money(record.total)}</span>
        </div>
      </div>

      {showBanking && (
        <div className={`mx-auto w-full ${surface.card}`}>
          <p className={`mb-2 text-[10px] font-semibold tracking-wider uppercase ${surface.muted}`}>Banking details</p>
          <div className="space-y-1">
            {[
              ['Bank', record.banking.bankName],
              ['Account holder', record.banking.accountHolder],
              ['Account number', record.banking.accountNumber],
              ['Account type', record.banking.accountType],
              ['Branch code', record.banking.branchCode],
              ['Reference', reference],
            ]
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label} className="grid grid-cols-[105px_1fr] gap-x-3">
                  <span className={`text-[11px] ${surface.muted}`}>{label}</span>
                  <span className={`text-xs font-medium break-words ${surface.value}`}>{value}</span>
                </div>
              ))}
          </div>
        </div>
      )}

      {template.showNotes && record.notes && (
        <div className="flex flex-col gap-1 text-sm">
          <p className={`mb-1 text-[11px] font-semibold tracking-wider uppercase ${surface.muted}`}>Notes</p>
          <p className="whitespace-pre-line">{record.notes}</p>
        </div>
      )}

      {footer && <p className={`border-t pt-4 text-center text-xs ${surface.rule} ${surface.muted}`}>{footer}</p>}
    </article>
  )
}

// Compact layout sketch used on template cards and in the editor.
export function TemplateThumbnail({ template }) {
  const surface = SURFACE[template.accent] ?? SURFACE.dark
  const justify =
    template.headerAlign === 'center' ? 'justify-center' : template.headerAlign === 'right' ? 'justify-end' : 'justify-start'

  return (
    <div aria-hidden="true" className={`flex h-40 flex-col gap-2 overflow-hidden rounded-xl border p-3 ${surface.wrap}`}>
      <div className={`flex items-center gap-2 ${justify}`}>
        {template.showLogo && <span className={`h-5 w-5 rounded ${surface.strong}`} />}
        <span className={`h-2 w-16 rounded ${surface.bar}`} />
      </div>
      <div className={`mt-1 h-3 w-full rounded ${surface.strong}`} />
      <div className="flex flex-col gap-1.5">
        <span className={`h-1.5 w-full rounded ${surface.bar}`} />
        <span className={`h-1.5 w-5/6 rounded ${surface.bar}`} />
        <span className={`h-1.5 w-2/3 rounded ${surface.bar}`} />
      </div>
      <div className="mt-auto flex justify-end">
        <span className={`h-2.5 w-14 rounded ${surface.strong}`} />
      </div>
    </div>
  )
}
