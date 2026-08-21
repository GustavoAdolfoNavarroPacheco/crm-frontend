import React from 'react';
import { cn } from '@/lib/utils';

export const PROBABILITIES = [
    { value: 100, label: '100% - Seguro', color: 'bg-green-500', textColor: 'text-green-950 dark:text-green-50', border: 'border-green-500' },
    { value: 80, label: '80% - Muy probable', color: 'bg-lime-500', textColor: 'text-lime-950 dark:text-lime-50', border: 'border-lime-500' },
    { value: 50, label: '50% - Media probabilidad', color: 'bg-yellow-500', textColor: 'text-yellow-950 dark:text-yellow-50', border: 'border-yellow-500' },
    { value: 20, label: '20% - Baja probabilidad', color: 'bg-orange-500', textColor: 'text-orange-950 dark:text-orange-50', border: 'border-orange-500' },
    { value: 0, label: '0% - Sin probabilidad', color: 'bg-red-500', textColor: 'text-red-950 dark:text-red-50', border: 'border-red-500' },
];

export function ProbabilityLegend({ className }: { className?: string }) {
    return (
        <div className={cn("flex flex-wrap items-center gap-1.5 md:gap-2", className)}>
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mr-1 shrink-0">
                Probabilidad:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
                {PROBABILITIES.map((p) => (
                    <div
                        key={p.value}
                        className="flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-border/70 bg-background/80 shadow-xs text-[10px] font-medium text-foreground/90 transition-colors"
                        title={p.label}
                    >
                        <div className={cn("w-2 h-2 rounded-full shrink-0 shadow-xs ring-1 ring-black/10 dark:ring-white/10", p.color)} />
                        <span className="whitespace-nowrap">{p.label}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

export function getProbabilityStyle(value: number | undefined, isFacturado: boolean = false) {
    if (isFacturado) return PROBABILITIES.find(p => p.value === 100);
    if (value === undefined) return null;
    return PROBABILITIES.find(p => p.value === value) || null;
}
