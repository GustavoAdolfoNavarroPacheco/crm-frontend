import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Cuando cambia, un error mostrado se descarta y se vuelve a intentar (p. ej. la ruta: navegar sale del error). */
  claveReinicio?: string;
  /** Ocupa toda la ventana (último recurso, fuera del layout) en vez de solo el área de contenido. */
  pantallaCompleta?: boolean;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/** Un fragmento que ya no existe (despliegue nuevo) o sin conexión: el aviso cambia porque recargar sí lo arregla. */
const esErrorDeCarga = (error: Error) => /dynamically imported module|Importing a module script failed|Loading chunk|ChunkLoadError/i.test(error.message);

/**
 * Evita la pantalla en blanco: sin esto, un error al RENDERIZAR cualquier componente desmonta toda la aplicación. Aquí el
 * error se contiene, se registra en consola y se ofrece reintentar o recargar. Solo atrapa errores de renderizado y de
 * ciclo de vida: los de eventos y los de promesas se siguen manejando donde ocurren (try/catch + toast).
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary] Error de renderizado:', error, info.componentStack);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps, prevState: ErrorBoundaryState) {
    // Solo si el error ya estaba mostrado antes de este cambio: un error lanzado justo al navegar no se reinicia solo.
    if (this.state.error && prevState.error && prevProps.claveReinicio !== this.props.claveReinicio) {
      this.setState({ error: null });
    }
  }

  private reintentar = () => this.setState({ error: null });

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return <PantallaError error={error} onReintentar={this.reintentar} pantallaCompleta={this.props.pantallaCompleta} />;
  }
}

function PantallaError({ error, onReintentar, pantallaCompleta }: { error: Error; onReintentar: () => void; pantallaCompleta?: boolean }) {
  const deCarga = esErrorDeCarga(error);
  return (
    // Dentro del layout el fondo ya es el de la app (azul claro): solo se centra la tarjeta. A pantalla completa no hay
    // layout detrás, así que se pone ese mismo fondo.
    <div role="alert" className={cn('flex w-full items-center justify-center px-4 py-10', pantallaCompleta ? 'min-h-screen bg-surface-accent' : 'min-h-[70vh]')}>
      {/* Una sola columna centrada: icono → título → texto → acciones. Las acciones comparten ancho y alto, y el detalle
          técnico (solo en desarrollo) va aparte, bajo un separador, para no desequilibrar el conjunto. */}
      <Card className="flex w-full max-w-lg flex-col items-center px-6 py-10 text-center sm:px-12 sm:py-12">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-primary ring-8 ring-accent/50">
          <AlertTriangle className="h-8 w-8" aria-hidden="true" />
        </span>

        <h1 className="mt-7 text-xl font-semibold text-foreground">
          {deCarga ? 'No se pudo cargar esta pantalla' : 'Algo salió mal en esta pantalla'}
        </h1>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground text-balance">
          {deCarga
            ? 'Puede que haya una versión nueva de la aplicación o que se haya perdido la conexión. Recarga la página para continuar.'
            : 'Ocurrió un error inesperado y no se perdió ningún dato guardado. Prueba de nuevo o recarga la página; si se repite, avisa al equipo de desarrollo.'}
        </p>

        <div className={cn('mt-9 grid w-full gap-3', deCarga ? 'max-w-xs' : 'sm:grid-cols-2')}>
          {!deCarga && (
            <Button type="button" variant="outline" onClick={onReintentar} className="h-11 w-full">
              Reintentar
            </Button>
          )}
          <Button type="button" onClick={() => window.location.reload()} className="order-first h-11 w-full gap-2 shadow-xs sm:order-last">
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Recargar la página
          </Button>
        </div>

        {import.meta.env.DEV && (
          <details className="mt-9 w-full border-t pt-4 text-left">
            <summary className="cursor-pointer text-xs font-medium text-muted-foreground">Detalle técnico (solo en desarrollo)</summary>
            <pre className="mt-3 max-h-40 overflow-auto whitespace-pre-wrap wrap-break-word rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground">{error.message}</pre>
          </details>
        )}
      </Card>
    </div>
  );
}

/** Contiene los errores de una página sin tumbar el menú ni la barra superior; al navegar a otra ruta se reinicia sola. */
export function ErrorBoundaryDeRuta({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <ErrorBoundary claveReinicio={pathname}>{children}</ErrorBoundary>;
}
