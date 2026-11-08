// What the resident sees for a report's status. Complaints are acted on by
// the barangay rather than "responders on the way".
export function statusLabel(t, report, status = report.status) {
  if (report.kind === 'complaint' && status === 'dispatched') return t('complaintActing')
  if (status === 'rejected') return t('statusRejectedShort')
  return t(`status.${status}`)
}

export const isOpenStatus = (status) => status !== 'resolved' && status !== 'rejected'
