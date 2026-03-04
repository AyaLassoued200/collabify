type Props = {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
};

export default function DateRange({ from, to, onChange }: Props) {
  return (
    <div className="flex items-center gap-3 bg-white rounded-xl border px-3 py-2">
      <span className="text-slate-500">📅</span>

      <input
        type="date"
        className="outline-none text-sm"
        value={from}
        onChange={(e) => onChange(e.target.value, to)}
      />
      <span className="text-slate-400 text-sm">→</span>
      <input
        type="date"
        className="outline-none text-sm"
        value={to}
        onChange={(e) => onChange(from, e.target.value)}
      />
    </div>
  );
}