export function StatusPill({ status }: { status: 'Verified' | 'Review' | 'Blocked' | 'Match' | string }) {
  const verified = status === 'Verified' || status === 'Match' || status === 'موثّق' || status === 'مطابق'
  const blocked = status === 'Blocked' || status === 'موقوف' || status === 'Missing' || status === 'ناقص'
  const tone = verified ? 'verified' : blocked ? 'stop' : 'review'
  return (
    <span className={`status-pill status-${tone}`}>
      <i />
      {status}
    </span>
  )
}
