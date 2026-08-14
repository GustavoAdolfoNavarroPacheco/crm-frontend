import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  PopoverAnchor,
} from '@/components/ui/popover';
import {
  DEPARTAMENTOS_COLOMBIA,
  searchCiudades,
  getCiudadById,
  getDepartamentoById,
  getCiudadesByDepartamento,
  CiudadData,
  LEGACY_LOCATION_MAP,
} from '@/data/colombiaDivipola';
import { MapPin, Search, Check, X, Building2, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface LocationSelectorProps {
  departamentoValue?: string;
  ciudadValue: string;
  onLocationChange: (data: {
    ciudadId: string;
    ciudadNombre: string;
    departamentoId: string;
    departamentoNombre: string;
  }) => void;
  environment?: 'local' | 'international';
  disabled?: boolean;
  required?: boolean;
  className?: string;
}

export function LocationSelector({
  departamentoValue = '',
  ciudadValue = '',
  onLocationChange,
  environment = 'local',
  disabled = false,
  required = false,
  className,
}: LocationSelectorProps) {
  // Estado local para búsqueda Typeahead
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Resolver la ciudad actual (soporta DANE ID, ID legado y nombre)
  const resolvedCiudad = useMemo(() => {
    if (!ciudadValue) return null;
    return getCiudadById(ciudadValue) || null;
  }, [ciudadValue]);

  // Departamento activo: el pasado por prop, o el deducido de la ciudad resuelta
  const activeDepartamentoId = useMemo(() => {
    if (departamentoValue) return departamentoValue;
    if (resolvedCiudad) return resolvedCiudad.departamentoId;
    if (ciudadValue && LEGACY_LOCATION_MAP[ciudadValue]) {
      return LEGACY_LOCATION_MAP[ciudadValue].departamentoId;
    }
    return '';
  }, [departamentoValue, resolvedCiudad, ciudadValue]);

  // Texto a mostrar en el campo de Ciudad
  const displayCiudadText = useMemo(() => {
    if (resolvedCiudad) {
      return resolvedCiudad.nombre;
    }
    if (ciudadValue && LEGACY_LOCATION_MAP[ciudadValue]) {
      return LEGACY_LOCATION_MAP[ciudadValue].nombreDisplay;
    }
    return ciudadValue || '';
  }, [resolvedCiudad, ciudadValue]);

  // Sincronizar término de búsqueda cuando cambia la selección externa
  useEffect(() => {
    setSearchTerm(displayCiudadText);
  }, [displayCiudadText]);

  // Ciudades filtradas por Typeahead (a partir de 2 caracteres o si el dropdown está abierto)
  const filteredCiudades = useMemo(() => {
    if (!searchTerm.trim()) {
      // Si no hay texto pero hay departamento seleccionado, listar los municipios del depto
      if (activeDepartamentoId) {
        return getCiudadesByDepartamento(activeDepartamentoId).slice(0, 15);
      }
      // Ciudades principales por defecto
      return [
        getCiudadById('11001'), // Bogotá
        getCiudadById('05001'), // Medellín
        getCiudadById('76001'), // Cali
        getCiudadById('08001'), // Barranquilla
        getCiudadById('68001'), // Bucaramanga
        getCiudadById('13001'), // Cartagena
        getCiudadById('54001'), // Cúcuta
        getCiudadById('66001'), // Pereira
        getCiudadById('17001'), // Manizales
        getCiudadById('63001'), // Armenia
      ].filter(Boolean) as CiudadData[];
    }

    return searchCiudades(searchTerm, activeDepartamentoId || undefined, 12);
  }, [searchTerm, activeDepartamentoId]);

  // Manejar cambio de Departamento
  const handleDepartamentoChange = (deptoId: string) => {
    const actualDeptoId = deptoId === 'all' ? '' : deptoId;
    const deptoObj = actualDeptoId ? getDepartamentoById(actualDeptoId) : undefined;

    // Si la ciudad actual no pertenece al nuevo departamento, limpiarla
    let nextCiudadId = ciudadValue;
    let nextCiudadNombre = displayCiudadText;

    if (resolvedCiudad && actualDeptoId && resolvedCiudad.departamentoId !== actualDeptoId) {
      nextCiudadId = '';
      nextCiudadNombre = '';
      setSearchTerm('');
    }

    onLocationChange({
      ciudadId: nextCiudadId,
      ciudadNombre: nextCiudadNombre,
      departamentoId: actualDeptoId,
      departamentoNombre: deptoObj?.nombre || '',
    });
  };

  // Manejar selección de Ciudad desde el Typeahead
  const handleSelectCiudad = (ciudad: CiudadData) => {
    setSearchTerm(ciudad.nombre);
    setIsOpen(false);

    onLocationChange({
      ciudadId: ciudad.id,
      ciudadNombre: ciudad.nombre,
      departamentoId: ciudad.departamentoId,
      departamentoNombre: ciudad.departamentoNombre,
    });
  };

  // Limpiar selección de ciudad
  const handleClearCiudad = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSearchTerm('');
    onLocationChange({
      ciudadId: '',
      ciudadNombre: '',
      departamentoId: activeDepartamentoId,
      departamentoNombre: getDepartamentoById(activeDepartamentoId)?.nombre || '',
    });
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  // Si estamos en entorno internacional, mostrar input libre o catálogo simple
  if (environment === 'international') {
    return (
      <div className={cn("grid grid-cols-1 gap-4", className)}>
        <div className="grid gap-2">
          <Label htmlFor="ciudad">Ciudad / País {required && '*'}</Label>
          <Input
            id="ciudad"
            placeholder="Ej: Madrid, Miami, Ciudad de México"
            value={ciudadValue}
            onChange={(e) => onLocationChange({
              ciudadId: e.target.value,
              ciudadNombre: e.target.value,
              departamentoId: '',
              departamentoNombre: '',
            })}
            disabled={disabled}
            required={required}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={cn("grid grid-cols-1 sm:grid-cols-2 gap-4", className)}>
      {/* 1. Selector de Departamento */}
      <div className="grid gap-2">
        <Label htmlFor="departamento-select" className="flex items-center gap-1">
          <span>Departamento</span>
          {required && <span className="text-destructive">*</span>}
        </Label>
        <Select
          value={activeDepartamentoId || 'all'}
          onValueChange={handleDepartamentoChange}
          disabled={disabled}
        >
          <SelectTrigger id="departamento-select" className="bg-background text-xs md:text-sm">
            <SelectValue placeholder="Todos los departamentos" />
          </SelectTrigger>
          <SelectContent className="max-h-72">
            <SelectItem value="all">
              <span className="text-muted-foreground italic">Todos los departamentos</span>
            </SelectItem>
            {DEPARTAMENTOS_COLOMBIA.map(dep => (
              <SelectItem key={dep.id} value={dep.id}>
                {dep.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* 2. Selector de Ciudad con Autocompletado (Typeahead) */}
      <div className="grid gap-2">
        <Label htmlFor="ciudad-typeahead" className="flex items-center justify-between">
          <span className="flex items-center gap-1">
            <span>Ciudad / Municipio</span>
            {required && <span className="text-destructive">*</span>}
          </span>
          {resolvedCiudad && (
            <span className="text-[10px] text-muted-foreground font-mono">
              DANE: {resolvedCiudad.id}
            </span>
          )}
        </Label>

        <Popover open={isOpen && !disabled} onOpenChange={setIsOpen}>
          <PopoverAnchor asChild>
            <div ref={containerRef} className="relative">
              <Input
                ref={inputRef}
                id="ciudad-typeahead"
                placeholder={activeDepartamentoId ? "Escribe o selecciona municipio..." : "Escribe ciudad (ej. Med, Buca)..."}
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  if (!isOpen) setIsOpen(true);
                }}
                onClick={() => {
                  if (!disabled) setIsOpen(true);
                }}
                onFocus={() => {
                  if (!disabled) setIsOpen(true);
                }}
                disabled={disabled}
                required={required && !ciudadValue}
                className={cn(
                  "bg-background text-xs md:text-sm pl-8 pr-7 cursor-pointer",
                  resolvedCiudad ? "border-primary/50" : ""
                )}
                autoComplete="off"
              />
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
              {searchTerm && !disabled && (
                <button
                  type="button"
                  onClick={handleClearCiudad}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded-sm"
                  tabIndex={-1}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </PopoverAnchor>

          <PopoverContent
            className="w-[var(--radix-popover-anchor-width,300px)] p-1 max-h-64 overflow-y-auto"
            align="start"
            onOpenAutoFocus={(e) => e.preventDefault()}
            onCloseAutoFocus={(e) => e.preventDefault()}
            onPointerDownOutside={(e) => {
              const target = e.target as HTMLElement | null;
              if (containerRef.current && target && containerRef.current.contains(target)) {
                e.preventDefault();
              }
            }}
          >
            {filteredCiudades.length === 0 ? (
              <div className="py-3 px-2 text-center text-xs text-muted-foreground">
                No se encontraron municipios para &quot;{searchTerm}&quot;
                {activeDepartamentoId && (
                  <button
                    type="button"
                    onClick={() => handleDepartamentoChange('all')}
                    className="block mx-auto mt-1.5 text-[11px] text-primary hover:underline font-medium"
                  >
                    Buscar en todos los departamentos
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-0.5">
                {filteredCiudades.map((ciudad) => {
                  const isSelected = resolvedCiudad?.id === ciudad.id;
                  return (
                    <button
                      key={ciudad.id}
                      type="button"
                      onClick={() => handleSelectCiudad(ciudad)}
                      className={cn(
                        "w-full text-left px-2.5 py-1.5 rounded-sm text-xs flex items-center justify-between gap-2 transition-colors",
                        isSelected
                          ? "bg-primary text-primary-foreground font-medium"
                          : "hover:bg-accent hover:text-accent-foreground text-foreground"
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <MapPin className={cn("h-3 w-3 shrink-0", isSelected ? "text-primary-foreground" : "text-muted-foreground")} />
                        <span className="truncate">{ciudad.nombre}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 text-[10px]">
                        <span className={cn(
                          "px-1.5 py-0.5 rounded border",
                          isSelected
                            ? "border-primary-foreground/30 bg-primary-foreground/10 text-primary-foreground"
                            : "border-border bg-muted/50 text-muted-foreground"
                        )}>
                          {ciudad.departamentoNombre}
                        </span>
                        {isSelected && <Check className="h-3 w-3" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
