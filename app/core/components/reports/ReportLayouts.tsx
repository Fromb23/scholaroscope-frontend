import type { ReactNode } from 'react';

export function ReportPageShell({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1180px] space-y-4 lg:space-y-5 ${className}`}>{children}</div>;
}







export function shouldUseSplitReportLayout(leftItemCount: number, rightHasContent: boolean): boolean {
  return leftItemCount > 0 && rightHasContent;
}
