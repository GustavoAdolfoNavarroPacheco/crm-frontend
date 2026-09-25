import { useState, useEffect } from 'react';
import { Handshake, Scale, Plus, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/CurrencyInput';
import { useData } from '@/contexts/DataContext';
import { Proyecto, CierreData } from '@/types';
import { clampNumber, validarArchivoPdf, FECHA_HISTORICA_MIN, dateInputMaxYearsFromNow } from '@/lib/validation';
import { cn, formatCurrency } from '@/lib/utils';
import { CampoFormulario } from '@/components/shared/formulario/FormularioDialogo';
import { CONTROL } from '@/components/shared/formulario/estilos';
import { ZonaArchivo } from '@/components/shared/formulario/ZonaArchivo';
import { PieFase, TarjetaFase } from './TarjetaFase';

interface FaseCierreProps {
  proyecto: Proyecto;
}

export function FaseCierre({ proyecto }: FaseCierreProps) {
  const { updateProyecto, uploadFile } = useData();
  const [precioFinal, setPrecioFinal] = useState(proyecto.cierre?.precioFinal || proyecto.valorAproximado || 0);
  const [contratoPdf, setContratoPdf] = useState(proyecto.cierre?.contratoPdf || '');
  const [porcentajeFacturacion, setPorcentajeFacturacion] = useState(proyecto.cierre?.porcentajeFacturacion || 33);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [facturasPorcentaje, setFacturasPorcentaje] = useState<number[]>(proyecto.cierre?.porcentajesDistribucion || [100]);
  const totalPorcentaje = facturasPorcentaje.reduce((a, b) => a + b, 0);
  const porcentajeValido = totalPorcentaje === 100;



  const initialDate = proyecto.fechasFases?.['cierre']
    ? new Date(proyecto.fechasFases['cierre']).toISOString().split('T')[0]
    : '';
  const [phaseDate, setPhaseDate] = useState(initialDate);

  const { toast } = useToast();

  // Sync state with props when proyecto changes
  useEffect(() => {
    setPrecioFinal(proyecto.cierre?.precioFinal || proyecto.valorAproximado || 0);
    setContratoPdf(proyecto.cierre?.contratoPdf || '');
    setPorcentajeFacturacion(proyecto.cierre?.porcentajeFacturacion || 33);
    setFacturasPorcentaje(proyecto.cierre?.porcentajesDistribucion || [100]);
    const newDate = proyecto.fechasFases?.['cierre']
      ? new Date(proyecto.fechasFases['cierre']).toISOString().split('T')[0]
      : '';
    setPhaseDate(newDate);
  }, [proyecto.id, proyecto.cierre, proyecto.valorAproximado, proyecto.fechasFases]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      let finalPdfUrl = contratoPdf;

      if (selectedFile) {
        const path = `proyectos/${proyecto.id}/contrato_${Date.now()}.pdf`;
        finalPdfUrl = await uploadFile(selectedFile, path);
      }

      const cierre: CierreData = {
        precioFinal,
        contratoPdf: finalPdfUrl || undefined,
        porcentajeFacturacion: totalPorcentaje,
        porcentajesDistribucion: facturasPorcentaje,
      };

      const now = new Date();
      const dateToSave = phaseDate ? (() => {
        const [y, m, d] = phaseDate.split('-').map(Number);
        return new Date(y, m - 1, d);
      })() : undefined;

      await updateProyecto(proyecto.id, {
        cierre,
        valorFinal: precioFinal,
        fechasFases: {
          ...proyecto.fechasFases,
          cierre: dateToSave as Date
        },
        metadataFases: {
          ...(proyecto.metadataFases || {}),
          cierre: {
            ...proyecto.metadataFases?.['cierre'],
            lastUpdated: now
          }
        },
        faseActual: 'cierre',
        etapaActual: 'START',
        faseGuardada: 'cierre',
        etapaGuardada: 'START'
      });

      setContratoPdf(finalPdfUrl);
      setSelectedFile(null);

      toast({
        title: "Cierre de proyecto guardado",
        description: "Los datos de cierre y facturación han sido actualizados."
      });
    } catch (error) {
      console.error('Error saving cierre:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "No se pudo guardar el cierre."
      });
    } finally {
      setIsSaving(false);
    }
  };

  const actualizarPorcentaje = (index: number, valor: number) => {
    const nuevos = [...facturasPorcentaje];
    nuevos[index] = clampNumber(valor, 0, 100);
    setFacturasPorcentaje(nuevos);
  };

  const agregarFactura = () => {
    setFacturasPorcentaje([...facturasPorcentaje, 0]);
  };

  const eliminarFactura = (index: number) => {
    setFacturasPorcentaje(facturasPorcentaje.filter((_, i) => i !== index));
  };

  // Reparte el 100 % en partes iguales (enteras); el residuo va a la última factura.
  const repartirIgual = () => {
    const n = facturasPorcentaje.length;
    const base = Math.floor(100 / n);
    setFacturasPorcentaje(Array.from({ length: n }, (_, i) => (i === n - 1 ? 100 - base * (n - 1) : base)));
  };

  const quitarContrato = () => {
    setSelectedFile(null);
    setContratoPdf('');
  };

  const diferencia = Math.round((100 - totalPorcentaje) * 100) / 100;
  // Contrato mostrado: el recién elegido (pendiente) o el ya guardado (URL).
  const contratoMostrado = selectedFile
    ? { nombre: selectedFile.name, detalle: `Se subirá al guardar · ${(selectedFile.size / 1024 / 1024).toLocaleString('es-CO', { maximumFractionDigits: 1 })} MB` }
    : contratoPdf
      ? { nombre: 'Contrato del proyecto', detalle: 'Guardado · clic para abrir', url: contratoPdf.startsWith('http') ? contratoPdf : undefined }
      : null;

  return (
    <TarjetaFase
      icon={Handshake}
      titulo="Cierre del proyecto"
      descripcion="Precio final pactado, contrato firmado y cómo se factura por entregas."
      pie={
        <PieFase
          idFecha="fecha-cierre"
          fecha={phaseDate}
          onFecha={setPhaseDate}
          fechaMin={FECHA_HISTORICA_MIN}
          fechaMax={dateInputMaxYearsFromNow(2)}
          ultimoGuardado={proyecto.metadataFases?.['cierre']?.lastUpdated}
          onGuardar={handleSave}
          guardando={isSaving}
          deshabilitado={!porcentajeValido}
          textoGuardar="Guardar cierre"
        />
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        {/* Precio y contrato */}
        <div className="flex flex-col gap-5">
          <CampoFormulario id="precioFinal" label="Precio final" ayuda="Precio pactado con el cliente; queda como valor final del proyecto.">
            <CurrencyInput
              id="precioFinal"
              value={precioFinal || 0}
              onChange={(val) => setPrecioFinal(val)}
              className={cn(CONTROL, 'h-12 text-lg font-semibold tabular-nums md:text-lg')}
            />
          </CampoFormulario>

          <CampoFormulario id="contrato-cierre" label="Contrato (PDF)">
            <ZonaArchivo
              id="contrato-cierre"
              archivo={contratoMostrado}
              onSeleccionar={(file) => {
                const error = validarArchivoPdf(file);
                if (error) {
                  toast({ variant: "destructive", title: "Archivo no válido", description: error });
                  return;
                }
                setSelectedFile(file);
                setContratoPdf(file.name);
              }}
              onQuitar={quitarContrato}
              accept=".pdf"
              formatos="Solo PDF"
              disabled={isSaving}
            />
          </CampoFormulario>
        </div>

        {/* Facturación por entregas */}
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-muted/10 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Facturación por entregas</h3>
              <p className="text-xs text-muted-foreground">Qué porcentaje del precio final se factura en cada entrega.</p>
            </div>
            {facturasPorcentaje.length > 1 && (
              <Button type="button" variant="ghost" size="sm" onClick={repartirIgual} className="h-8 gap-1.5 text-xs text-primary hover:bg-primary/10 hover:text-primary">
                <Scale className="h-3.5 w-3.5" />
                Repartir en partes iguales
              </Button>
            )}
          </div>

          {/* Barra con el reparto: un tramo por factura. */}
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
            {facturasPorcentaje.map((porcentaje, index) => (
              <div
                key={index}
                className="h-full border-r-2 border-card transition-[width] duration-500 ease-out last:border-r-0 motion-reduce:transition-none"
                style={{ width: `${Math.min(porcentaje, 100)}%`, backgroundColor: `hsl(var(--primary) / ${Math.max(1 - index * 0.2, 0.35)})` }}
              />
            ))}
          </div>

          <ul className="flex flex-col gap-2">
            {facturasPorcentaje.map((porcentaje, index) => (
              <li key={index} className="flex items-center gap-3 animate-in fade-in-0 slide-in-from-bottom-1 duration-200">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: `hsl(var(--primary) / ${Math.max(1 - index * 0.2, 0.35)})` }}
                  aria-hidden="true"
                />
                <span className="w-20 shrink-0 text-sm font-medium text-foreground">Factura {index + 1}</span>
                <CampoPorcentaje
                  valor={porcentaje}
                  onChange={(v) => actualizarPorcentaje(index, v)}
                  etiqueta={`Porcentaje de la factura ${index + 1}`}
                />
                <span className="min-w-0 flex-1 truncate text-right text-sm tabular-nums text-muted-foreground" title={formatCurrency((precioFinal * porcentaje) / 100)}>
                  {formatCurrency((precioFinal * porcentaje) / 100)}
                </span>
                {facturasPorcentaje.length > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => eliminarFactura(index)}
                    className="h-8 w-8 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    aria-label={`Quitar factura ${index + 1}`}
                    title="Quitar factura"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                ) : (
                  <span className="w-8 shrink-0" aria-hidden="true" />
                )}
              </li>
            ))}
          </ul>

          <Button type="button" variant="outline" onClick={agregarFactura} className="h-9 w-fit gap-1.5 border-dashed bg-card text-xs">
            <Plus className="h-3.5 w-3.5" />
            Agregar factura
          </Button>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <p
              role="status"
              className={cn(
                'flex items-center gap-1.5 text-xs font-medium',
                porcentajeValido ? 'text-emerald-700 dark:text-emerald-400' : 'text-destructive',
              )}
            >
              {porcentajeValido ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
              {porcentajeValido
                ? 'Los porcentajes suman 100 %'
                : diferencia > 0
                  ? `Faltan ${diferencia} % para completar el 100 %`
                  : `Sobran ${Math.abs(diferencia)} %: el total debe ser 100 %`}
            </p>
            <p className="text-sm">
              <span className="text-muted-foreground">Total </span>
              <span className="font-semibold tabular-nums text-foreground">{formatCurrency(precioFinal)}</span>
            </p>
          </div>
        </div>
      </div>
    </TarjetaFase>
  );
}

/** Porcentaje de una factura: se puede borrar mientras se escribe (sin el 0 pegado) y al salir
 * vacío queda en 0. Acepta decimales con punto o coma. */
function CampoPorcentaje({ valor, onChange, etiqueta }: { valor: number; onChange: (v: number) => void; etiqueta: string }) {
  const [texto, setTexto] = useState(String(valor));
  // El texto solo se reemplaza cuando el valor cambia desde fuera ("Repartir en partes iguales",
  // o el tope de 100 %): si lo escrito ya equivale al valor (incluido "" = 0), se deja tal cual,
  // así el campo se puede vaciar sin que reaparezca el 0.
  useEffect(() => {
    setTexto((actual) => {
      const escrito = actual === '' || actual === '.' ? 0 : parseFloat(actual);
      return escrito === valor ? actual : String(valor);
    });
  }, [valor]);

  return (
    <div className="relative w-24 shrink-0">
      <Input
        type="text"
        inputMode="decimal"
        value={texto}
        aria-label={etiqueta}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={() => setTexto(String(valor))}
        onChange={(e) => {
          const limpio = e.target.value.replace(',', '.').replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
          setTexto(limpio);
          onChange(limpio === '' || limpio === '.' ? 0 : parseFloat(limpio));
        }}
        className={cn(CONTROL, 'h-9 pr-7 text-right tabular-nums')}
      />
      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
    </div>
  );
}
