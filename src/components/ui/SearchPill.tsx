import { Search, SlidersHorizontal, X } from 'lucide-react';

interface SearchPillProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  onFilterClick?: () => void;
  filterActive?: boolean;
  ariaLabel?: string;
}

export function SearchPill({
  value,
  onChange,
  placeholder,
  onFilterClick,
  filterActive = false,
  ariaLabel,
}: SearchPillProps) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative flex-1">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C6B64]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel ?? placeholder}
          className="h-12 w-full rounded-full border border-black/8 bg-white pl-11 pr-10 text-sm text-[#141414] placeholder:text-[#73726B] shadow-[0_2px_10px_rgba(20,20,20,0.04)] transition focus:border-black/25 focus:shadow-[0_4px_14px_rgba(20,20,20,0.07)] focus:outline-none"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Hapus pencarian"
            className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#595852] transition hover:bg-black/6 hover:text-[#141414]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {onFilterClick && (
        <button
          type="button"
          onClick={onFilterClick}
          aria-label="Filter koleksi"
          aria-pressed={filterActive}
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border transition ${
            filterActive
              ? 'border-[#141414] bg-[#141414] text-white'
              : 'border-black/8 bg-white text-[#141414] shadow-[0_2px_10px_rgba(20,20,20,0.04)] hover:bg-[#F3F2ED]'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
