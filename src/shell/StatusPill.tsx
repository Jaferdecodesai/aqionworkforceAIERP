export function StatusPill({ status }: { status: 'Verified' | 'Review' | 'Blocked' | 'Match' | string }) {
  const tone = status === 'Verified' || status === 'Match' ? 'verified' : status === 'Blocked' ? 'stop' : 'review'
  return (
    <span className={`status-pill status-${tone}`}>
      <i />
      {status}
    </span>
  )
}
