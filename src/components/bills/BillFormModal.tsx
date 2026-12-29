import { useState, type FormEvent } from 'react'
import {
  CATEGORY_META,
  FREQUENCY_LABELS,
  getTodayIST,
  type BillAmountType,
  type BillCategory,
  type BillFrequency,
  type BillItem,
} from '../../services/notifications/billSchedule'
import { ModalSheet } from '../common/ModalSheet'

export interface BillFormPayload {
  editingId: string | null
  title: string
  category: BillCategory
  amountType: BillAmountType
  amount: number | null
  frequency: BillFrequency
  customDays?: number
  anchorDay: number
  dueDate: string
  accountNote: string
}

interface BillFormModalProps {
  initialBill?: BillItem
  onClose: () => void
  onSave: (payload: BillFormPayload) => void | Promise<void>
}

export function BillFormModal({ initialBill, onClose, onSave }: BillFormModalProps) {
  const [title, setTitle] = useState(initialBill?.title ?? '')
  const [category, setCategory] = useState<BillCategory>(initialBill?.category ?? 'credit-card')
  const [amountType, setAmountType] = useState<BillAmountType>(
    initialBill?.amountType ?? 'fixed',
  )
  const [amountInput, setAmountInput] = useState(
    initialBill?.amount !== null && initialBill?.amount !== undefined
      ? String(initialBill.amount)
      : '',
  )
  const [frequency, setFrequency] = useState<BillFrequency>(
    initialBill?.frequency ?? 'monthly',
  )
  const [customDaysInput, setCustomDaysInput] = useState(
    String(initialBill?.customDays ?? 28),
  )
  const [dueDate, setDueDate] = useState(initialBill?.dueDate ?? getTodayIST())
  const [accountNote, setAccountNote] = useState(initialBill?.accountNote ?? '')

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const cleanTitle = title.trim()
    if (!cleanTitle || !dueDate) return

    const parsedAmt = amountInput.trim() ? Number.parseFloat(amountInput) : null
    const amount =
      parsedAmt !== null && Number.isFinite(parsedAmt) && parsedAmt >= 0 ? parsedAmt : null
    const anchorDay = Number.parseInt(dueDate.split('-')[2] ?? '1', 10) || 1
    const customDays = Math.max(1, Number.parseInt(customDaysInput, 10) || 28)

    void onSave({
      editingId: initialBill?.id ?? null,
      title: cleanTitle,
      category,
      amountType,
      amount,
      frequency,
      customDays: frequency === 'custom-days' ? customDays : undefined,
      anchorDay,
      dueDate,
      accountNote: accountNote.trim(),
    })
  }

  return (
    <ModalSheet
      title={initialBill ? 'Edit Bill' : 'Add New Bill'}
      onClose={onClose}
    >
      <form
        onSubmit={handleSubmit}
        style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}
      >
        <div className="form-field">
          <label className="form-label" htmlFor="bill-title-input">
            Bill Name *
          </label>
          <input
            id="bill-title-input"
            type="text"
            required
            placeholder="e.g. HDFC Credit Card, Electricity, Jio"
            className="form-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="form-row-2">
          <div className="form-field">
            <label className="form-label" htmlFor="bill-cat-select">
              Category
            </label>
            <select
              id="bill-cat-select"
              className="form-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as BillCategory)}
            >
              {(Object.keys(CATEGORY_META) as BillCategory[]).map((key) => (
                <option key={key} value={key}>
                  {CATEGORY_META[key].emoji} {CATEGORY_META[key].label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="bill-due-input">
              Due Date *
            </label>
            <input
              id="bill-due-input"
              type="date"
              required
              className="form-input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="bill-freq-select">
            Billing Cycle
          </label>
          <select
            id="bill-freq-select"
            className="form-select"
            value={frequency}
            onChange={(e) => setFrequency(e.target.value as BillFrequency)}
          >
            {(Object.keys(FREQUENCY_LABELS) as BillFrequency[]).map((freq) => (
              <option key={freq} value={freq}>
                {FREQUENCY_LABELS[freq]}
              </option>
            ))}
          </select>

          {frequency === 'custom-days' && (
            <div style={{ marginTop: '0.45rem' }}>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="3650"
                className="form-input"
                placeholder="Repeat every N days (e.g. 28 or 84)"
                value={customDaysInput}
                onChange={(e) => setCustomDaysInput(e.target.value)}
              />
              <div className="preset-chips">
                {[28, 56, 84, 90].map((d) => (
                  <button
                    key={d}
                    type="button"
                    className="preset-chip"
                    onClick={() => setCustomDaysInput(String(d))}
                  >
                    {d} days
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="form-row-2">
          <div className="form-field">
            <span className="form-label">Amount Type</span>
            <div className="segmented-toggle">
              <button
                type="button"
                className={amountType === 'fixed' ? 'seg-btn active' : 'seg-btn'}
                onClick={() => setAmountType('fixed')}
              >
                Fixed ₹
              </button>
              <button
                type="button"
                className={amountType === 'variable' ? 'seg-btn active' : 'seg-btn'}
                onClick={() => setAmountType('variable')}
              >
                Variable
              </button>
            </div>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="bill-amt-input">
              {amountType === 'fixed' ? 'Amount (₹)' : 'Est. / Current ₹'}
            </label>
            <input
              id="bill-amt-input"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              placeholder={amountType === 'variable' ? 'Optional' : 'e.g. 999'}
              className="form-input"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
            />
          </div>
        </div>

        <div className="form-field">
          <label className="form-label" htmlFor="bill-note-input">
            Account / Card Hint (Optional)
          </label>
          <input
            id="bill-note-input"
            type="text"
            placeholder="e.g. HDFC •••• 4821 · Pay via CRED"
            className="form-input"
            value={accountNote}
            onChange={(e) => setAccountNote(e.target.value)}
          />
        </div>

        <button type="submit" className="primary-cta-btn">
          {initialBill ? 'Save Changes' : 'Save Bill Schedule'}
        </button>
      </form>
    </ModalSheet>
  )
}
