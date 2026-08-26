import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface PaginationBarProps {
  page: number;
  totalPages: number;
  totalItems: number;
  startIndex: number; // 0-based, inclusive
  endIndex: number; // 0-based, exclusive
  onPageChange: (page: number) => void;
  compact?: boolean;
  itemLabel?: string;
  className?: string;
}

// Genera la lista de números de página a mostrar, con "..." cuando hay
// demasiadas páginas para listarlas todas (siempre visibles: 1, la última,
// la actual y sus vecinas inmediatas).
function getPageNumbers(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const pages: (number | 'ellipsis')[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) pages.push('ellipsis');
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < total - 1) pages.push('ellipsis');
  pages.push(total);

  return pages;
}

export function PaginationBar({
  page,
  totalPages,
  totalItems,
  startIndex,
  endIndex,
  onPageChange,
  compact = false,
  itemLabel = 'registros',
  className,
}: PaginationBarProps) {
  if (totalItems === 0) return null;

  const canGoPrev = page > 1;
  const canGoNext = page < totalPages;
  const pageNumbers = getPageNumbers(page, totalPages);

  return (
    <div
      className={cn(
        'flex shrink-0 flex-col-reverse items-center justify-between gap-2 border-t border-border bg-card sm:flex-row',
        compact ? 'px-2 py-1.5' : 'px-4 py-3',
        className,
      )}
    >
      <div className={cn('text-muted-foreground', compact ? 'text-[10px]' : 'text-xs')}>
        Mostrando{' '}
        <span className="font-medium text-foreground">
          {startIndex + 1}–{endIndex}
        </span>{' '}
        de <span className="font-medium text-foreground">{totalItems}</span> {itemLabel}
      </div>

      {totalPages > 1 && (
        <nav aria-label="Paginación" className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size={compact ? 'sm' : 'default'}
            className={cn('gap-1', compact ? 'h-7 px-2 text-xs' : 'h-9 px-3')}
            disabled={!canGoPrev}
            aria-disabled={!canGoPrev}
            onClick={() => canGoPrev && onPageChange(page - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Anterior</span>
          </Button>

          {/* Móvil: solo "Página X de Y" para evitar desbordamiento horizontal */}
          <span className={cn('px-2 text-muted-foreground sm:hidden', compact ? 'text-[10px]' : 'text-xs')}>
            {page} / {totalPages}
          </span>

          <div className="hidden items-center gap-1 sm:flex">
            {pageNumbers.map((p, idx) =>
              p === 'ellipsis' ? (
                <span
                  key={`ellipsis-${idx}`}
                  className={cn('select-none px-1 text-muted-foreground', compact ? 'text-xs' : 'text-sm')}
                  aria-hidden="true"
                >
                  …
                </span>
              ) : (
                <Button
                  key={p}
                  type="button"
                  variant={p === page ? 'default' : 'outline'}
                  size={compact ? 'sm' : 'default'}
                  className={cn(compact ? 'h-7 w-7 p-0 text-xs' : 'h-9 w-9 p-0')}
                  aria-current={p === page ? 'page' : undefined}
                  onClick={() => p !== page && onPageChange(p)}
                >
                  {p}
                </Button>
              ),
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size={compact ? 'sm' : 'default'}
            className={cn('gap-1', compact ? 'h-7 px-2 text-xs' : 'h-9 px-3')}
            disabled={!canGoNext}
            aria-disabled={!canGoNext}
            onClick={() => canGoNext && onPageChange(page + 1)}
          >
            <span className="hidden sm:inline">Siguiente</span>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </nav>
      )}
    </div>
  );
}
