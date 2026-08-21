import { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: { label: string; href: string; icon?: ReactNode };
  className?: string;
}

/**
 * Estado vacío compartido para paneles de Métricas (gráficas/tablas sin datos).
 * Modelado sobre el patrón ya usado en el dashboard Comercial.
 */
export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <Card className={cn('h-full border-dashed flex flex-col items-center justify-center text-center bg-muted/5 px-4 py-6', className)}>
      <span className="text-muted-foreground/40 mb-3 [&>svg]:h-10 [&>svg]:w-10">{icon}</span>
      <p className="text-sm font-semibold text-muted-foreground mb-1">{title}</p>
      {description && (
        <p className="text-xs text-muted-foreground/70 mb-3 max-w-xs">{description}</p>
      )}
      {action && (
        <Button variant="outline" size="sm" asChild className="gap-2">
          <a href={action.href}>
            {action.icon}
            {action.label}
          </a>
        </Button>
      )}
    </Card>
  );
}
