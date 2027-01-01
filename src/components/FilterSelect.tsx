import { useId } from 'react';
import { ChevronDown } from 'lucide-react';

interface FilterSelectProps {
  title: string;
  placeholder: string;
  groups: { label: string; options: string[] }[];
  selected: string | null;
  onSelect: (value: string | null) => void;
}

// Системный <select>: на телефоне открывается родной список с прокруткой.
// text-base (16px) — при меньшем шрифте iOS приближает страницу при фокусе.
export const FilterSelect = ({ title, placeholder, groups, selected, onSelect }: FilterSelectProps) => {
  const id = useId();
  return (
    <div className="space-y-2.5">
      <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-widest text-muted-foreground">{title}</label>
      <div className="relative">
        <select
          id={id}
          value={selected ?? ''}
          onChange={e => onSelect(e.target.value || null)}
          className={`w-full appearance-none rounded-xl border pl-3 pr-10 py-2 text-base font-medium transition-all duration-200 focus:outline-none focus-visible:ring-1 focus-visible:ring-primary
            ${selected
              ? 'bg-primary/15 border-primary text-primary cinema-glow'
              : 'bg-secondary border-border text-secondary-foreground hover:border-muted-foreground/40'
            }`}
        >
          <option value="" className="bg-card text-foreground">{placeholder}</option>
          {groups.map(group => (
            <optgroup key={group.label} label={group.label} className="bg-card text-muted-foreground">
              {group.options.map(option => (
                <option key={option} value={option} className="bg-card text-foreground">{option}</option>
              ))}
            </optgroup>
          ))}
        </select>
        <ChevronDown className={`pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 ${selected ? 'text-primary' : 'text-muted-foreground'}`} />
      </div>
    </div>
  );
};
