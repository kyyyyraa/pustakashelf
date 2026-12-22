import type { EffectiveLoanStatus } from '../../types/library';

const STATUS_STYLE: Record<
  EffectiveLoanStatus,
  { label: string; bg: string; ink: string }
> = {
  PENDING: {
    label: 'Menunggu ACC',
    bg: 'bg-[#FEF4E2]',
    ink: 'text-[#8C4F08]',
  },
  ACTIVE: {
    label: 'Sedang Dipinjam',
    bg: 'bg-[#EAF1FE]',
    ink: 'text-[#1D4ED8]',
  },
  OVERDUE: {
    label: 'Terlambat',
    bg: 'bg-[#FCEAEA]',
    ink: 'text-[#A61B1B]',
  },
  RETURNED: {
    label: 'Dikembalikan',
    bg: 'bg-[#E7F5EE]',
    ink: 'text-[#16653E]',
  },
  REJECTED: {
    label: 'Ditolak',
    bg: 'bg-[#FCEAEA]',
    ink: 'text-[#A61B1B]',
  },
  CANCELLED: {
    label: 'Dibatalkan',
    bg: 'bg-[#EEEDE8]',
    ink: 'text-[#4A4944]',
  },
};

export function StatusPill({
  status,
  customLabel,
}: {
  status: EffectiveLoanStatus;
  customLabel?: string;
}) {
  const style = STATUS_STYLE[status];
  return (
    <span
      className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-semibold leading-none ${style.bg} ${style.ink}`}
    >
      {customLabel ?? style.label}
    </span>
  );
}
