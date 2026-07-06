export default function Flag({ iso2, className = '' }: { iso2: string | null; className?: string }) {
  if (!iso2) return <span className={`inline-block w-6 text-center ${className}`}>--</span>
  return <span className={`fi fi-${iso2.toLowerCase()} rounded-sm shadow-sm ${className}`} />
}
