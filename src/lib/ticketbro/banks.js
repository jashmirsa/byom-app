// South African settlement banks with their universal branch codes. Codes are defaults; the organizer can edit them.
export const SA_BANKS = [
  { name: 'ABSA', branchCode: '632005' },
  { name: 'Capitec Bank', branchCode: '470010' },
  { name: 'Capitec Business', branchCode: '450105' },
  { name: 'Discovery Bank', branchCode: '679000' },
  { name: 'FNB (First National Bank)', branchCode: '250655' },
  { name: 'Investec', branchCode: '580105' },
  { name: 'Nedbank', branchCode: '198765' },
  { name: 'Standard Bank', branchCode: '051001' },
  { name: 'TymeBank', branchCode: '678910' },
]

export const ENTITY_TYPES = [
  { id: 'sole_proprietor', label: 'Sole proprietor' },
  { id: 'company', label: 'Registered company' },
]

export const ACCOUNT_TYPES = [
  { id: 'cheque', label: 'Cheque / current' },
  { id: 'savings', label: 'Savings' },
  { id: 'transmission', label: 'Transmission' },
]

export const maskAccountNumber = (number) => (number ? `•••• ${String(number).slice(-4)}` : '')
export const isValidAccountNumber = (value) => /^\d{6,16}$/.test(String(value ?? ''))
export const isValidBranchCode = (value) => /^\d{6}$/.test(String(value ?? ''))
