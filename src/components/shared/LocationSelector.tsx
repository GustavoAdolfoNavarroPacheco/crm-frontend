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
  normalizeSearchText,
  CiudadData,
  LEGACY_LOCATION_MAP,
} from '@/data/colombiaDivipola';
import { loadWorldCountries, getMajorCities, COLOMBIA_ISO, WorldCountriesApi, WorldCountry, MajorCity } from '@/data/worldCountries';
import { MapPin, Search, X, Globe, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TEXT_LIMITS } from '@/lib/validation';
import { CONTROL, CONTROL_SELECT } from '@/components/shared/formulario/estilos';

/** Mismo label que CampoFormulario (formularios estándar), el único lugar donde se usa este selector. */
const LABEL = 'flex min-h-5 items-center gap-0.5 text-[13px] font-medium leading-none text-foreground';
const ASTERISCO = 'text-primary';

// Países sugeridos por defecto en el typeahead (mercados donde más operamos), antes de escribir una búsqueda.
const DEFAULT_PAIS_CODES = ['CO', 'US', 'MX', 'ES', 'PA', 'PE', 'EC', 'CL', 'AR', 'BR'];

export interface LocationSelectorProps {
  paisValue?: string;
  departamentoValue?: string;
  ciudadValue: string;
  onLocationChange: (data: {
    pais: string;
    paisNombre: string;
    ciudadId: string;
    ciudadNombre: string;
    departamentoId: string;
    departamentoNombre: string;
  }) => void;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}

export function LocationSelector({
  paisValue = '',
  departamentoValue = '',
  ciudadValue = '',
  onLocationChange,
  disabled = false,
  required = false,
  className,
}: LocationSelectorProps) {
  const effectivePais = paisValue || COLOMBIA_ISO;
  const isColombia = effectivePais === COLOMBIA_ISO;

  // Catálogo mundial (país + estado/provincia), cargado bajo demanda para no inflar el bundle inicial.
  const [worldData, setWorldData] = useState<WorldCountriesApi | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadWorldCountries().then((api) => { if (!cancelled) setWorldData(api); });
    return () => { cancelled = true; };
  }, []);

  const paisNombre = useMemo(() => {
    if (isColombia) return worldData?.getCountryByCode(COLOMBIA_ISO)?.name || 'Colombia';
    return worldData?.getCountryByCode(effectivePais)?.name || effectivePais;
  }, [worldData, effectivePais, isColombia]);

  // ── Typeahead de País ──
  const [paisSearchTerm, setPaisSearchTerm] = useState(paisNombre);
  const [paisOpen, setPaisOpen] = useState(false);
  const [paisHighlighted, setPaisHighlighted] = useState(0);
  const paisInputRef = useRef<HTMLInputElement>(null);
  const paisContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPaisSearchTerm(paisNombre);
  }, [paisNombre]);

  const filteredPaises = useMemo((): WorldCountry[] => {
    if (!worldData) return [];
    const all = worldData.getAllCountries();
    const term = paisSearchTerm.trim();
    if (!term || normalizeSearchText(term) === normalizeSearchText(paisNombre)) {
      return DEFAULT_PAIS_CODES.map((code) => worldData.getCountryByCode(code)).filter(Boolean) as WorldCountry[];
    }
    const normalized = normalizeSearchText(term);
    return all.filter((c) => normalizeSearchText(c.name).includes(normalized)).slice(0, 20);
  }, [worldData, paisSearchTerm, paisNombre]);

  useEffect(() => {
    setPaisHighlighted(0);
  }, [filteredPaises]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (paisContainerRef.current && !paisContainerRef.current.contains(event.target as Node)) {
        setPaisOpen(false);
      }
    };
    if (paisOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [paisOpen]);

  const handleSelectPais = (country: WorldCountry) => {
    setPaisOpen(false);
    setPaisSearchTerm(country.name);
    if (country.isoCode === effectivePais) return;
    // Cambiar de país invalida el departamento/ciudad previos (espacios de códigos distintos entre países).
    onLocationChange({
      pais: country.isoCode,
      paisNombre: country.name,
      ciudadId: '',
      ciudadNombre: '',
      departamentoId: '',
      departamentoNombre: '',
    });
  };

  // ── Departamento/Estado/Provincia (países distintos de Colombia): se completa automáticamente al
  // elegir una ciudad de la lista curada, pero también se permite editar/escribir libremente.
  const handleDepartamentoLibreChange = (value: string) => {
    onLocationChange({
      pais: effectivePais,
      paisNombre,
      ciudadId: ciudadValue,
      ciudadNombre: ciudadValue,
      departamentoId: value,
      departamentoNombre: value,
    });
  };

  const handleCiudadLibreChange = (value: string) => {
    const match = citiesOfSelection.find(c => normalizeSearchText(c.name) === normalizeSearchText(value));
    onLocationChange({
      pais: effectivePais,
      paisNombre,
      ciudadId: value,
      ciudadNombre: value,
      departamentoId: match ? match.state : departamentoValue,
      departamentoNombre: match ? match.state : departamentoValue,
    });
  };

  // ── Ciudad (países distintos de Colombia): typeahead respaldado por una lista curada de
  // ciudades principales por país (no el catálogo mundial completo). Sigue permitiendo texto
  // libre: cada tecla guarda el valor, y además se sugieren coincidencias si las hay.
  const [cityOpen, setCityOpen] = useState(false);
  const [cityHighlighted, setCityHighlighted] = useState(0);
  const cityContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (cityContainerRef.current && !cityContainerRef.current.contains(event.target as Node)) {
        setCityOpen(false);
      }
    };
    if (cityOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [cityOpen]);

  const citiesOfSelection = useMemo((): MajorCity[] => {
    if (isColombia) return [];
    return getMajorCities(effectivePais);
  }, [isColombia, effectivePais]);

  const filteredCities = useMemo((): MajorCity[] => {
    const term = ciudadValue.trim();
    if (!term) return citiesOfSelection;
    const normalized = normalizeSearchText(term);
    return citiesOfSelection.filter((c) => normalizeSearchText(c.name).includes(normalized));
  }, [citiesOfSelection, ciudadValue]);

  useEffect(() => {
    setCityHighlighted(0);
  }, [filteredCities]);

  // Al seleccionar una ciudad de la lista curada, el departamento/estado/provincia se completa solo.
  const handleSelectCity = (city: MajorCity) => {
    setCityOpen(false);
    onLocationChange({
      pais: effectivePais,
      paisNombre,
      ciudadId: city.name,
      ciudadNombre: city.name,
      departamentoId: city.state,
      departamentoNombre: city.state,
    });
  };

  const handleCityKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!cityOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter') {
        setCityOpen(true);
        e.preventDefault();
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCityHighlighted(prev => (prev < filteredCities.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCityHighlighted(prev => (prev > 0 ? prev - 1 : filteredCities.length - 1));
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setCityOpen(false);
    }
  };

  // ── Colombia: cascada Departamento/Ciudad (DIVIPOLA), sin cambios de comportamiento ──
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const resolvedCiudad = useMemo(() => {
    if (!isColombia || !ciudadValue) return null;
    return getCiudadById(ciudadValue) || null;
  }, [isColombia, ciudadValue]);

  const activeDepartamentoId = useMemo(() => {
    if (departamentoValue) return departamentoValue;
    if (resolvedCiudad) return resolvedCiudad.departamentoId;
    if (ciudadValue && LEGACY_LOCATION_MAP[ciudadValue]) {
      return LEGACY_LOCATION_MAP[ciudadValue].departamentoId;
    }
    return '';
  }, [departamentoValue, resolvedCiudad, ciudadValue]);

  const displayCiudadText = useMemo(() => {
    if (resolvedCiudad) return resolvedCiudad.nombre;
    if (ciudadValue && LEGACY_LOCATION_MAP[ciudadValue]) {
      return LEGACY_LOCATION_MAP[ciudadValue].nombreDisplay;
    }
    return ciudadValue || '';
  }, [resolvedCiudad, ciudadValue]);

  useEffect(() => {
    setSearchTerm(displayCiudadText);
  }, [displayCiudadText]);

  const filteredCiudades = useMemo(() => {
    if (!isColombia) return [];
    if (!searchTerm.trim()) {
      if (activeDepartamentoId) {
        return getCiudadesByDepartamento(activeDepartamentoId).slice(0, 15);
      }
      return [
        getCiudadById('11001'), getCiudadById('05001'), getCiudadById('76001'),
        getCiudadById('08001'), getCiudadById('68001'), getCiudadById('13001'),
        getCiudadById('54001'), getCiudadById('66001'), getCiudadById('17001'),
        getCiudadById('63001'),
      ].filter(Boolean) as CiudadData[];
    }
    return searchCiudades(searchTerm, activeDepartamentoId || undefined, 12);
  }, [isColombia, searchTerm, activeDepartamentoId]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [filteredCiudades]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDownGlobal = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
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

  const handleDepartamentoChange = (deptoId: string) => {
    const actualDeptoId = deptoId === 'all' ? '' : deptoId;
    const deptoObj = actualDeptoId ? getDepartamentoById(actualDeptoId) : undefined;

    let nextCiudadId = ciudadValue;
    let nextCiudadNombre = displayCiudadText;

    if (resolvedCiudad && actualDeptoId && resolvedCiudad.departamentoId !== actualDeptoId) {
      nextCiudadId = '';
      nextCiudadNombre = '';
      setSearchTerm('');
    }

    onLocationChange({
      pais: COLOMBIA_ISO,
      paisNombre,
      ciudadId: nextCiudadId,
      ciudadNombre: nextCiudadNombre,
      departamentoId: actualDeptoId,
      departamentoNombre: deptoObj?.nombre || '',
    });
  };

  const handleSelectCiudad = (ciudad: CiudadData) => {
    setSearchTerm(ciudad.nombre);
    setIsOpen(false);

    onLocationChange({
      pais: COLOMBIA_ISO,
      paisNombre,
      ciudadId: ciudad.id,
      ciudadNombre: ciudad.nombre,
      departamentoId: ciudad.departamentoId,
      departamentoNombre: ciudad.departamentoNombre,
    });
  };

  const handleClearCiudad = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSearchTerm('');
    onLocationChange({
      pais: COLOMBIA_ISO,
      paisNombre,
      ciudadId: '',
      ciudadNombre: '',
      departamentoId: activeDepartamentoId,
      departamentoNombre: getDepartamentoById(activeDepartamentoId)?.nombre || '',
    });
    if (inputRef.current) inputRef.current.focus();
  };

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

  const handlePaisKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!paisOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter') {
        setPaisOpen(true);
        e.preventDefault();
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setPaisHighlighted(prev => (prev < filteredPaises.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setPaisHighlighted(prev => (prev > 0 ? prev - 1 : filteredPaises.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredPaises[paisHighlighted]) handleSelectPais(filteredPaises[paisHighlighted]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setPaisOpen(false);
    }
  };

  const paisLoading = !worldData;

  return (
    <div className={cn("grid grid-cols-1 gap-4", className)}>
      {/* 0. Selector de País (typeahead) */}
      <div className="relative flex min-w-0 flex-col gap-1.5">
        <Label htmlFor="pais-typeahead" className={LABEL}>
          <span>País</span>
          {required && <span className={ASTERISCO}>*</span>}
        </Label>
        <div ref={paisContainerRef} className="relative">
          <div className="relative">
            <Input
              ref={paisInputRef}
              id="pais-typeahead"
              placeholder={paisLoading ? 'Cargando países...' : 'Escribe para buscar un país...'}
              value={paisSearchTerm}
              onChange={(e) => { setPaisSearchTerm(e.target.value); setPaisOpen(true); }}
              onFocus={() => { if (!disabled && !paisLoading) setPaisOpen(true); }}
              onClick={() => { if (!disabled && !paisLoading) setPaisOpen(true); }}
              onKeyDown={handlePaisKeyDown}
              disabled={disabled || paisLoading}
              maxLength={TEXT_LIMITS.busqueda}
              className={cn(CONTROL, 'cursor-pointer pl-8')}
              autoComplete="off"
            />
            {paisLoading ? (
              <Loader2 className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground animate-spin" />
            ) : (
              <Globe className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            )}
          </div>

          {paisOpen && !disabled && !paisLoading && (
            <div className="absolute left-0 right-0 top-full z-[100] mt-1 max-h-64 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-lg outline-none animate-in fade-in-0 zoom-in-95 duration-100">
              {filteredPaises.length === 0 ? (
                <div className="py-3 px-2 text-center text-xs text-muted-foreground">
                  No se encontraron países para &quot;{paisSearchTerm}&quot;
                </div>
              ) : (
                <div className="space-y-0.5">
                  {filteredPaises.map((country, idx) => (
                    <button
                      key={country.isoCode}
                      type="button"
                      onClick={() => handleSelectPais(country)}
                      onMouseEnter={() => setPaisHighlighted(idx)}
                      className={cn(
                        "w-full text-left px-2.5 py-1.5 rounded-sm text-xs flex items-center gap-2 transition-colors cursor-pointer",
                        country.isoCode === effectivePais
                          ? "bg-primary text-primary-foreground font-medium"
                          : paisHighlighted === idx
                          ? "bg-accent text-accent-foreground"
                          : "hover:bg-accent hover:text-accent-foreground text-foreground"
                      )}
                    >
                      <Globe className={cn("h-3 w-3 shrink-0", country.isoCode === effectivePais ? "text-primary-foreground" : "text-muted-foreground")} />
                      <span className="truncate">{country.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {isColombia ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* 1. Selector de Departamento */}
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="departamento-select" className={LABEL}>
              <span>Departamento</span>
              {required && <span className={ASTERISCO}>*</span>}
            </Label>
            <Select
              value={activeDepartamentoId || 'all'}
              onValueChange={handleDepartamentoChange}
              disabled={disabled}
            >
              <SelectTrigger id="departamento-select" className={CONTROL_SELECT}>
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
          <div className="relative flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="ciudad-typeahead" className={cn(LABEL, 'justify-between')}>
              <span className="flex items-center gap-0.5">
                <span>Ciudad / Municipio</span>
                {required && <span className={ASTERISCO}>*</span>}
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
                  maxLength={TEXT_LIMITS.busqueda}
                  className={cn(
                    CONTROL, "cursor-pointer pl-8 pr-7",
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
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* 1. Departamento / Estado / Provincia: se completa al elegir la ciudad o se puede escribir libremente */}
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="estado-input" className={LABEL}>Departamento / Estado / Provincia</Label>
            <Input
              id="estado-input"
              value={departamentoValue}
              onChange={(e) => handleDepartamentoLibreChange(e.target.value)}
              disabled={disabled}
              placeholder="Ej: Florida, Texas, Aragón..."
              title="Departamento, Estado o Provincia"
              maxLength={TEXT_LIMITS.ubicacionLibre}
              className={CONTROL}
            />
          </div>

          {/* 2. Ciudad: typeahead respaldado por una lista curada de ciudades principales, con texto libre como respaldo */}
          <div className="relative flex min-w-0 flex-col gap-1.5">
            <Label htmlFor="ciudad-libre" className={LABEL}>
              Ciudad {required && <span className={ASTERISCO}>*</span>}
            </Label>
            <div ref={cityContainerRef} className="relative">
              <div className="relative">
                <Input
                  id="ciudad-libre"
                  placeholder="Ej: Miami, Madrid, Ciudad de México"
                  value={ciudadValue}
                  onChange={(e) => { handleCiudadLibreChange(e.target.value); setCityOpen(true); }}
                  onFocus={() => { if (!disabled) setCityOpen(true); }}
                  onClick={() => { if (!disabled) setCityOpen(true); }}
                  onKeyDown={handleCityKeyDown}
                  disabled={disabled}
                  required={required}
                  maxLength={TEXT_LIMITS.ubicacionLibre}
                  className={cn(CONTROL, 'pl-8')}
                  autoComplete="off"
                />
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
              </div>

              {cityOpen && !disabled && filteredCities.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-[100] mt-1 max-h-64 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-lg outline-none animate-in fade-in-0 zoom-in-95 duration-100">
                  <div className="space-y-0.5">
                    {filteredCities.map((city, idx) => (
                      <button
                        key={city.name}
                        type="button"
                        onClick={() => handleSelectCity(city)}
                        onMouseEnter={() => setCityHighlighted(idx)}
                        className={cn(
                          "w-full text-left px-2.5 py-1.5 rounded-sm text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer",
                          cityHighlighted === idx
                            ? "bg-accent text-accent-foreground"
                            : "hover:bg-accent hover:text-accent-foreground text-foreground"
                        )}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <MapPin className="h-3 w-3 shrink-0 text-muted-foreground" />
                          <span className="truncate">{city.name}</span>
                        </span>
                        <span className="text-[10px] text-muted-foreground shrink-0">{city.state}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
