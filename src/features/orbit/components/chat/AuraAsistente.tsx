import { Bot } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Avatar del asistente: anillo cónico que gira lento (más rápido mientras piensa) alrededor de
 * un núcleo con el ícono. Es la firma visual del apartado. */
export function AuraAsistente({ activa, tamano = 'lg' }: { activa: boolean; tamano?: 'lg' | 'sm' }) {
  const lg = tamano === 'lg';
  return (
    <span className={cn('relative flex shrink-0 items-center justify-center', lg ? 'h-12 w-12' : 'h-8 w-8')}>
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-0 rounded-full opacity-80 blur-md motion-reduce:animate-none animate-spin',
          '[background:conic-gradient(from_0deg,hsl(var(--primary)),hsl(var(--primary)/0.15),hsl(var(--primary)))]',
          activa ? '[animation-duration:1.4s]' : '[animation-duration:7s]',
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-0 rounded-full motion-reduce:animate-none animate-spin',
          '[background:conic-gradient(from_0deg,hsl(var(--primary)),hsl(var(--primary)/0.2),hsl(var(--primary)))]',
          activa ? '[animation-duration:1.4s]' : '[animation-duration:7s]',
        )}
      />
      <span className={cn('relative flex items-center justify-center rounded-full bg-card text-primary shadow-inner', lg ? 'h-[42px] w-[42px]' : 'h-[26px] w-[26px]')}>
        <Bot className={lg ? 'h-5 w-5' : 'h-3.5 w-3.5'} />
      </span>
    </span>
  );
}
