import { cn } from "@/lib/utils";
import { Minus, Plus } from "lucide-react";
import {
  RATING_SKIP_LABELS,
  type RatingSkipStatus,
} from "@/lib/productCompletion";

interface RatingProps {
  value: number;
  onChange: (value: number) => void;
  status?: RatingSkipStatus | null;
  onStatusChange?: (status: RatingSkipStatus) => void;
  max?: number;
  disabled?: boolean;
}

interface RatingSkipChoicesProps {
  status?: RatingSkipStatus | null;
  onChange: (status: RatingSkipStatus) => void;
  disabled?: boolean;
}

export function RatingSkipChoices({
  status,
  onChange,
  disabled = false,
}: RatingSkipChoicesProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {(Object.keys(RATING_SKIP_LABELS) as RatingSkipStatus[]).map((option) => (
        <button
          key={option}
          type="button"
          disabled={disabled}
          aria-pressed={status === option}
          onClick={() => onChange(option)}
          className={cn(
            "rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors",
            status === option
              ? "border-primary bg-primary/10 text-primary"
              : "border-border bg-card text-muted-foreground hover:text-foreground",
            disabled && "cursor-not-allowed opacity-50",
          )}
        >
          {RATING_SKIP_LABELS[option]}
        </button>
      ))}
    </div>
  );
}

export function Rating({
  value,
  onChange,
  status,
  onStatusChange,
  max = 5,
  disabled = false,
}: RatingProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        {Array.from({ length: max }).map((_, i) => {
          const rating = i + 1;
          return (
            <button
              key={rating}
              type="button"
              disabled={disabled}
              aria-label={`Rate ${rating}`}
              onClick={() => onChange(rating)}
              className={cn(
                "w-10 h-10 rounded-full flex items-center justify-center transition-colors text-base font-bold",
                !status && rating <= value
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted text-muted-foreground hover:bg-muted/80 border border-border/50",
                disabled && "opacity-50 cursor-not-allowed"
              )}
            >
              {rating}
            </button>
          );
        })}
      </div>
      {onStatusChange && (
        <RatingSkipChoices status={status} onChange={onStatusChange} disabled={disabled} />
      )}
    </div>
  );
}

interface SegmentedControlProps {
  options: { label: string; value: string }[];
  value: string;
  onChange: (value: string) => void;
  status?: RatingSkipStatus | null;
  onStatusChange?: (status: RatingSkipStatus) => void;
  disabled?: boolean;
}

export function SegmentedControl({
  options,
  value,
  onChange,
  status,
  onStatusChange,
  disabled,
}: SegmentedControlProps) {
  return (
    <div className="space-y-2">
      <div className="flex w-full bg-muted p-1 rounded-lg gap-1 border">
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            className={cn(
              "flex-1 py-2.5 text-sm font-medium rounded-md transition-all",
              !status && value === opt.value
                ? "bg-card text-foreground shadow-sm ring-1 ring-border"
                : "text-muted-foreground hover:text-foreground",
              disabled && "opacity-50 cursor-not-allowed"
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
      {onStatusChange && (
        <RatingSkipChoices status={status} onChange={onStatusChange} disabled={disabled} />
      )}
    </div>
  );
}

interface TraitsSelectorProps {
  options: string[];
  value: string[];
  onChange: (value: string[]) => void;
  disabled?: boolean;
}

export function TraitsSelector({ options, value, onChange, disabled }: TraitsSelectorProps) {
  const toggle = (opt: string) => {
    if (value.includes(opt)) {
      onChange(value.filter(v => v !== opt));
    } else {
      onChange([...value, opt]);
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      {options.map(opt => {
        const isSelected = value.includes(opt);
        return (
          <button
            key={opt}
            type="button"
            disabled={disabled}
            onClick={() => toggle(opt)}
            className={cn(
              "px-4 py-2 rounded-full text-sm font-medium transition-colors border",
              isSelected 
                ? "bg-primary border-primary text-primary-foreground shadow-sm" 
                : "bg-card border-border text-foreground hover:bg-muted",
              disabled && "opacity-50 cursor-not-allowed"
            )}
          >
            {opt}
          </button>
        );
      })}
    </div>
  );
}

interface RMDialProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
}

export function RMDial({ value, onChange, min = 78, max = 122, disabled }: RMDialProps) {
  const handleDec = () => { if (value > min) onChange(value - 1); };
  const handleInc = () => { if (value < max) onChange(value + 1); };
  
  return (
    <div className="flex flex-col items-center p-6 bg-card rounded-xl border shadow-sm">
      <div className="flex items-center justify-between w-full max-w-[280px]">
        <button type="button" disabled={disabled || value <= min} onClick={handleDec}
          className="w-14 h-14 rounded-full flex items-center justify-center bg-muted text-muted-foreground shadow-sm border hover:bg-accent disabled:opacity-50 transition-colors">
          <Minus size={24} />
        </button>
        <div className="text-6xl font-bold tracking-tighter text-foreground tabular-nums">{value}</div>
        <button type="button" disabled={disabled || value >= max} onClick={handleInc}
          className="w-14 h-14 rounded-full flex items-center justify-center bg-muted text-muted-foreground shadow-sm border hover:bg-accent disabled:opacity-50 transition-colors">
          <Plus size={24} />
        </button>
      </div>
    </div>
  );
}

// Maturity dial: 0.0 – 8.0 in 0.1 steps (stored as number with 1 decimal)
interface MaturityDialProps {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

export function MaturityDial({ value, onChange, disabled }: MaturityDialProps) {
  const MIN = 0.0;
  const MAX = 8.0;
  const round1 = (n: number) => Math.round(n * 10) / 10;

  const handleDec = () => { const next = round1(value - 0.1); if (next >= MIN) onChange(next); };
  const handleInc = () => { const next = round1(value + 0.1); if (next <= MAX) onChange(next); };

  return (
    <div className="flex flex-col items-center p-6 bg-card rounded-xl border shadow-sm">
      <div className="text-xs text-muted-foreground uppercase tracking-wider mb-3 font-semibold">Maturity Group</div>
      <div className="flex items-center justify-between w-full max-w-[280px]">
        <button type="button" disabled={disabled || value <= MIN} onClick={handleDec}
          className="w-14 h-14 rounded-full flex items-center justify-center bg-muted text-muted-foreground shadow-sm border hover:bg-accent disabled:opacity-50 transition-colors">
          <Minus size={24} />
        </button>
        <div className="text-6xl font-bold tracking-tighter text-foreground tabular-nums">
          {value.toFixed(1)}
        </div>
        <button type="button" disabled={disabled || value >= MAX} onClick={handleInc}
          className="w-14 h-14 rounded-full flex items-center justify-center bg-muted text-muted-foreground shadow-sm border hover:bg-accent disabled:opacity-50 transition-colors">
          <Plus size={24} />
        </button>
      </div>
    </div>
  );
}
