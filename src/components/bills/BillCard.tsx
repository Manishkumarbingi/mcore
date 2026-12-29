import {
  CATEGORY_META,
  evaluateBillReminder,
  formatFrequencyBadge,
  formatINR,
  formatReadableDate,
  type BillItem,
} from '../../services/notifications/billSchedule'

interface BillCardProps {
  bill: BillItem
  todayIST: string
  onSelect: (bill: BillItem) => void
}

export function BillCard({ bill, todayIST, onSelect }: BillCardProps) {
  const ev = evaluateBillReminder(bill, todayIST)
  const cat = CATEGORY_META[bill.category]
  const cardClass = [
    'bill-card',
    ev.urgency === 'overdue' ? 'overdue' : '',
    ev.urgency === 'today' ? 'today' : '',
    bill.completed ? 'completed' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button type="button" className={cardClass} onClick={() => onSelect(bill)}>
      <div className="bill-card-left">
        <span className="bill-cat-icon" aria-hidden="true">
          {cat.emoji}
        </span>
        <div className="bill-info">
          <span className="bill-title">{bill.title}</span>
          <span className="bill-meta-line">
            {formatFrequencyBadge(bill)} · Due {formatReadableDate(bill.dueDate)}
            {bill.accountNote ? ` · ${bill.accountNote}` : ''}
          </span>
        </div>
      </div>

      <div className="bill-card-right">
        <span className="bill-amount">{formatINR(bill.amount, bill.amountType)}</span>
        <span className={`urgency-pill ${ev.urgency}`}>{ev.badgeText}</span>
      </div>
    </button>
  )
}
