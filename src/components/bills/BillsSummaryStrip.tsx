interface BillsSummaryStripProps {
  urgentCount: number
  activeCount: number
  upcomingTotal: number
}

export function BillsSummaryStrip({
  urgentCount,
  activeCount,
  upcomingTotal,
}: BillsSummaryStripProps) {
  return (
    <section className="bills-summary-grid" aria-label="Bills summary">
      <div className={urgentCount > 0 ? 'summary-stat-card urgent' : 'summary-stat-card'}>
        <span className="summary-stat-label">Due / Soon</span>
        <span className="summary-stat-value">{urgentCount}</span>
      </div>

      <div className="summary-stat-card">
        <span className="summary-stat-label">Active Bills</span>
        <span className="summary-stat-value">{activeCount}</span>
      </div>

      <div className="summary-stat-card">
        <span className="summary-stat-label">Cycle Known ₹</span>
        <span className="summary-stat-value">
          ₹{upcomingTotal.toLocaleString('en-IN')}
        </span>
      </div>
    </section>
  )
}
