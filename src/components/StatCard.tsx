type Props = {
  label: string;
  value: string | number;
  active?: boolean;
};

export default function StatCard({ label, value, active }: Props) {
  return (
    <div
      className={
        "rounded-full border px-5 py-3 text-center min-w-[170px] " +
        (active
          ? "bg-[#8f6a5a] text-white border-transparent"
          : "bg-white text-slate-600 border-slate-200")
      }
    >
      <div className={"text-xs " + (active ? "text-white/80" : "text-slate-500")}>{label}</div>
      <div className="text-lg font-semibold">{value}</div>
    </div>
  );
}