import { AlertCircle } from 'lucide-react';

interface ValidationSummaryProps {
  errors: string[];
  title?: string;
}

export function ValidationSummary({
  errors,
  title = 'Semakan Pengesahan Diperlukan',
}: ValidationSummaryProps) {
  if (!errors.length) return null;

  return (
    <div
      role="alert"
      className="bg-red-50 border border-red-200 rounded-lg p-4 space-y-2 text-red-900"
    >
      <div className="flex items-center gap-2 font-semibold text-sm">
        <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
        <span>{title}</span>
      </div>
      <ul className="list-disc pl-5 space-y-1 text-xs text-red-800">
        {errors.map((err, i) => (
          <li key={i}>{err}</li>
        ))}
      </ul>
    </div>
  );
}
