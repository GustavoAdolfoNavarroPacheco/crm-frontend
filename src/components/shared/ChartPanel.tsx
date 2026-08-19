import { ReactNode } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface ChartPanelProps {
  title: string;
  icon?: ReactNode;
  description?: string;
  headerExtra?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}

/**
 * Card wrapper for a chart/table panel: header is fixed-height (shrink-0), content
 * fills whatever vertical space the parent flex/grid row gives it (flex-1 min-h-0),
 * so a ResponsiveContainer child scales to the panel instead of forcing a fixed px height.
 */
export function ChartPanel({
  title,
  icon,
  description,
  headerExtra,
  children,
  className,
  contentClassName,
}: ChartPanelProps) {
  return (
    <Card className={cn('flex flex-col min-h-0 h-full overflow-hidden shadow-sm border-muted/30 bg-card/50', className)}>
      <CardHeader className="shrink-0 border-b bg-muted/5 py-2.5 px-3.5 space-y-0.5">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            {icon}
            <CardTitle className="text-sm font-bold truncate leading-tight">{title}</CardTitle>
          </div>
          {headerExtra}
        </div>
        {description && (
          <p className="text-[11px] text-muted-foreground truncate leading-tight">{description}</p>
        )}
      </CardHeader>
      <CardContent className={cn('flex-1 min-h-0 p-2.5', contentClassName)}>{children}</CardContent>
    </Card>
  );
}
