import { Search } from "lucide-react";

type Props = {
  value: string;
  onChange: (v: string) => void;
  onSearch: () => void;
  placeholder?: string;
  widthClassName?: string; // ex: "w-[420px]" ou "w-full"
  buttonLabel?: string; // ex: "Chercher"
};

export default function SearchInput({
  value,
  onChange,
  onSearch,
  placeholder = "Rechercher...",
  widthClassName = "w-[420px]",
  buttonLabel = "Chercher",
}: Props) {
  return (
    <div
      className={[
        "flex items-center bg-white border border-[#f0e3dc] rounded-2xl",
        "shadow-sm overflow-hidden",
        "focus-within:ring-2 focus-within:ring-[#ead0c3] transition",
        widthClassName,
      ].join(" ")}
    >
      <div className="px-3 flex items-center">
        <Search className="h-4 w-4 text-[#b99a8b]" />
      </div>

      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && onSearch()}
        className="flex-1 py-3 text-sm outline-none bg-transparent"
        placeholder={placeholder}
      />

      <button
        type="button"
        onClick={onSearch}
        className="px-4 py-3 bg-[#ead0c3] hover:bg-[#e3c2b3] text-sm font-medium transition"
      >
        {buttonLabel}
      </button>
    </div>
  );
}