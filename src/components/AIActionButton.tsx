import { Loader2, Wand2 } from 'lucide-react';

interface AIActionButtonProps {
  label: string;
  loadingLabel?: string;
  loading: boolean;
  disabled?: boolean;
  onClick: () => void;
  variant?: 'primary' | 'secondary';
}

export function AIActionButton({
  label,
  loadingLabel = 'Menjana dengan Gemini AI...',
  loading,
  disabled = false,
  onClick,
  variant = 'primary',
}: AIActionButtonProps) {
  const cls =
    variant === 'primary'
      ? 'bg-teal-600 hover:bg-teal-700 text-white border-transparent'
      : 'bg-white hover:bg-slate-50 text-[#0F2744] border-slate-300';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading || disabled}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 disabled:cursor-not-allowed ${cls}`}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <Wand2 className="w-4 h-4" />
      )}
      <span>{loading ? loadingLabel : label}</span>
    </button>
  );
}
