// Payment gateway abstraction. A provider takes an amount and returns a reference and a status.
// Real gateways (Paystack, PayFast, Yoco) implement the same `charge` contract, usually via a redirect flow.
// Only the sandbox provider is live today. It never moves money.

const randomHex = (bytes = 12) => {
  const values = new Uint8Array(bytes)
  globalThis.crypto.getRandomValues(values)
  return [...values].map((value) => value.toString(16).padStart(2, '0')).join('')
}

export const sandboxPaymentProvider = {
  id: 'sandbox',
  label: 'Sandbox / Test checkout',
  isLive: false,
  async charge({ amountCents }) {
    return { reference: `sbx_${randomHex()}`, status: 'paid', amountCents }
  },
}

export function getPaymentProvider() {
  return sandboxPaymentProvider
}
