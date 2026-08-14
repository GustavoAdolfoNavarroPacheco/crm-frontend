import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DEPARTAMENTOS_COLOMBIA,
  searchCiudades,
  getCiudadById,
  getDepartamentoById,
  getCiudadesByDepartamento,
  CiudadData,
  LEGACY_LOCATION_MAP,
} from '@/data/colombiaDivipola';
import { MapPin, Search, X } from 'lucide-react';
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
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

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

  // Ciudades filtradas por Typeahead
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

  // Reiniciar índice resaltado al cambiar resultados
  useEffect(() => {
    setHighlightedIndex(0);
  }, [filteredCiudades]);

  // Manejar clics fuera del contenedor para cerrar el desplegable
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDownGlobal = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
      document.addEventListener('keydown', handleKeyDownGlobal);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDownGlobal);
    };
  }, [isOpen]);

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

  // Manejo de teclado en el input (flechas arriba/abajo y Enter)
  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter') {
        setIsOpen(true);
        e.preventDefault();
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex(prev => (prev < filteredCiudades.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(prev => (prev > 0 ? prev - 1 : filteredCiudades.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredCiudades[highlightedIndex]) {
        handleSelectCiudad(filteredCiudades[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  // Si estamos en entorno internacional, mostrar input libre con valor resuelto
  if (environment === 'international') {
    const intDisplay = displayCiudadText || ciudadValue;
    return (
      <div className={cn("grid grid-cols-1 gap-4", className)}>
        <div className="grid gap-2">
          <Label htmlFor="ciudad">Ciudad / País {required && '*'}</Label>
          <Input
            id="ciudad"
            placeholder="Ej: Madrid, Miami, Ciudad de México, Houston"
            value={intDisplay}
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
      <div className="grid gap-2 relative">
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

        <div ref={containerRef} className="relative">
          <div className="relative">
            <Input
              ref={inputRef}
              id="ciudad-typeahead"
              placeholder={activeDepartamentoId ? "Escribe o selecciona municipio..." : "Escribe ciudad (ej. Med, Buca)..."}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setIsOpen(true);
              }}
              onFocus={() => {
                if (!disabled) setIsOpen(true);
              }}
              onClick={() => {
                if (!disabled) setIsOpen(true);
              }}
              onKeyDown={handleInputKeyDown}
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

          {/* Menú flotante de resultados (Posicionamiento absoluto directo sin conflicto de Portals) */}
          {isOpen && !disabled && (
            <div
              ref={listRef}
              className="absolute left-0 right-0 top-full z-[100] mt-1 max-h-64 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-lg outline-none animate-in fade-in-0 zoom-in-95 duration-100"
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
                  {filteredCiudades.map((ciudad, idx) => {
                    const isSelected = resolvedCiudad?.id === ciudad.id;
                    const isHighlighted = highlightedIndex === idx;
                    return (
                      <button
                        key={ciudad.id}
                        type="button"
                        onClick={() => handleSelectCiudad(ciudad)}
                        onMouseEnter={() => setHighlightedIndex(idx)}
                        className={cn(
                          "w-full text-left px-2.5 py-1.5 rounded-sm text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer",
                          isSelected
                            ? "bg-primary text-primary-foreground font-medium"
                            : isHighlighted
                            ? "bg-accent text-accent-foreground"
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
                          <span className={cn(
                            "font-mono opacity-60",
                            isSelected ? "text-primary-foreground" : "text-muted-foreground"
                          )}>
                            {ciudad.id}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
