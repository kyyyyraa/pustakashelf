import { AlertTriangle, Clock } from 'lucide-react';

export function LiveLoanBadge({
  daysRemaining,
  isOverdue,
  dueLabel,
}: {
  daysRemaining: number;
  isOverdue: boolean;
  dueLabel: string;
}) {
  if (isOverdue) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md bg-[#FCEAEA] px-2.5 py-1 text-xs font-semibold text-[#A61B1B]">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{dueLabel}</span>
      </span>
    );
  }

  if (daysRemaining === 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md bg-[#FEF4E2] px-2.5 py-1 text-xs font-semibold text-[#8C4F08]">
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{dueLabel}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EAF1FE] px-2.5 py-1 text-xs font-semibold text-[#1D4ED8]">
      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{dueLabel}</span>
    </span>
  );
}
