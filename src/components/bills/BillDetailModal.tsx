import { useState } from 'react'
import {
  CATEGORY_META,
  evaluateBillReminder,
  formatFrequencyBadge,
  formatReadableDate,
  type BillItem,
} from '../../services/notifications/billSchedule'
import { ModalSheet } from '../common/ModalSheet'

interface BillDetailModalProps {
  bill: BillItem
  todayIST: string
  onClose: () => void
  onMarkPaid: (bill: BillItem, paidAmount: number | null) => void
  onTestAlert: (bill: BillItem) => void
  onEdit: (bill: BillItem) => void
  onDelete: (bill: BillItem) => void
}

export function BillDetailModal({
  bill,
  todayIST,
  onClose,
  onMarkPaid,
  onTestAlert,
  onEdit,
  onDelete,
}: BillDetailModalProps) {
  const [amountInput, setAmountInput] = useState<string>(() =>
    bill.amount !== null ? String(bill.amount) : '',
  )

  const ev = evaluateBillReminder(bill, todayIST)
  const cat = CATEGORY_META[bill.category]

  const handlePayClick = () => {
    const parsed = amountInput.trim() ? Number.parseFloat(amountInput) : null
    const finalAmt =
      parsed !== null && Number.isFinite(parsed) && parsed >= 0 ? parsed : bill.amount
    onMarkPaid(bill, finalAmt)
  }

  return (
    <ModalSheet
      headerLeft={<span className={`urgency-pill ${ev.urgency}`}>{ev.badgeText}</span>}
      title={`${cat.emoji} ${bill.title}`}
      ariaLabel={`About ${bill.title}`}
      onClose={onClose}
    >
      <div className="alert-detail-box">
        <div className="alert-detail-row">
          <span className="alert-detail-key">Due Date</span>
          <span className="alert-detail-val">{formatReadableDate(bill.dueDate)}</span>
        </div>
        <div className="alert-detail-row">
          <span className="alert-detail-key">Schedule</span>
          <span className="alert-detail-val">
            {formatFrequencyBadge(bill)} ({bill.amountType})
          </span>
        </div>
        <div className="alert-detail-row">
          <span className="alert-detail-key">Category</span>
          <span className="alert-detail-val">{cat.label}</span>
        </div>
        {bill.accountNote && (
          <div className="alert-detail-row">
            <span className="alert-detail-key">Account / Note</span>
            <span className="alert-detail-val">{bill.accountNote}</span>
          </div>
        )}
      </div>

      <div className="info-callout-box">
        <strong>11:00 AM Offline Schedule:</strong> Alerts fire <strong>3d before</strong>,{' '}
        <strong>1d before</strong>, <strong>on due day</strong>, <strong>1d after</strong>, and{' '}
        <strong>every 3 days</strong> thereafter until marked paid.
      </div>

      {!bill.completed && (
        <>
          <div className="form-field">
            <label className="form-label" htmlFor="pay-amount-field">
              Amount Paid (₹){' '}
              {bill.amountType === 'variable' ? '— Variable bill' : '(Optional edit)'}
            </label>
            <input
              id="pay-amount-field"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              placeholder="Enter ₹ amount paid"
              className="form-input"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
            />
          </div>

          <button type="button" className="primary-cta-btn" onClick={handlePayClick}>
            ✓ Mark as Paid
          </button>
        </>
      )}

      <div className="secondary-actions-row">
        <button
          type="button"
          className="secondary-action-btn"
          onClick={() => onTestAlert(bill)}
        >
          🔔 Test Alert
        </button>
        <button
          type="button"
          className="secondary-action-btn"
          onClick={() => onEdit(bill)}
        >
          ✎ Edit
        </button>
        <button
          type="button"
          className="secondary-action-btn danger"
          onClick={() => onDelete(bill)}
        >
          Delete
        </button>
      </div>
    </ModalSheet>
  )
}
