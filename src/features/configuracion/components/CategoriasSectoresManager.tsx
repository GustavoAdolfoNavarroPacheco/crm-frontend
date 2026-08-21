import { useState, useMemo } from 'react';
import {
  Layers,
  Building2,
  Search,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Loader2,
  FolderKanban,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { cn } from '@/lib/utils';

interface Item {
  id: string;
  nombre: string;
}

interface CategoriasSectoresManagerProps {
  categorias: Item[];
  sectores: Item[];
  proyectosCountByCategoria: Record<string, number>;
  empresasCountBySector: Record<string, number>;
  onAddCategoria: (nombre: string) => Promise<void>;
  onUpdateCategoria: (id: string, nombre: string) => Promise<void>;
  onDeleteCategoria: (id: string) => Promise<void>;
  onAddSector: (nombre: string) => Promise<void>;
  onUpdateSector: (id: string, nombre: string) => Promise<void>;
  onDeleteSector: (id: string) => Promise<void>;
  isReadOnly?: boolean;
}

type FilterView = 'all' | 'categorias' | 'sectores';

export function CategoriasSectoresManager({
  categorias,
  sectores,
  proyectosCountByCategoria,
  empresasCountBySector,
  onAddCategoria,
  onUpdateCategoria,
  onDeleteCategoria,
  onAddSector,
  onUpdateSector,
  onDeleteSector,
  isReadOnly = false,
}: CategoriasSectoresManagerProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeView, setActiveView] = useState<FilterView>('all');

  // Estado para Categorías
  const [newCatName, setNewCatName] = useState('');
  const [isAddingCat, setIsAddingCat] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [isSavingCat, setIsSavingCat] = useState(false);
  const [deleteCatTarget, setDeleteCatTarget] = useState<Item | null>(null);

  // Estado para Sectores
  const [newSecName, setNewSecName] = useState('');
  const [isAddingSec, setIsAddingSec] = useState(false);
  const [editingSecId, setEditingSecId] = useState<string | null>(null);
  const [editSecName, setEditSecName] = useState('');
  const [isSavingSec, setIsSavingSec] = useState(false);
  const [deleteSecTarget, setDeleteSecTarget] = useState<Item | null>(null);

  // Filtrado de Categorías
  const filteredCategorias = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return categorias;
    return categorias.filter((c) => c.nombre.toLowerCase().includes(term));
  }, [categorias, searchTerm]);

  // Filtrado de Sectores
  const filteredSectores = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return sectores;
    return sectores.filter((s) => s.nombre.toLowerCase().includes(term));
  }, [sectores, searchTerm]);

  // Handlers Categorías
  const handleAddCategoria = async () => {
    if (!newCatName.trim() || isAddingCat) return;
    setIsAddingCat(true);
    try {
      await onAddCategoria(newCatName.trim());
      setNewCatName('');
    } finally {
      setIsAddingCat(false);
    }
  };

  const handleSaveEditCategoria = async (id: string) => {
    if (!editCatName.trim() || isSavingCat) return;
    setIsSavingCat(true);
    try {
      await onUpdateCategoria(id, editCatName.trim());
      setEditingCatId(null);
      setEditCatName('');
    } finally {
      setIsSavingCat(false);
    }
  };

  // Handlers Sectores
  const handleAddSector = async () => {
    if (!newSecName.trim() || isAddingSec) return;
    setIsAddingSec(true);
    try {
      await onAddSector(newSecName.trim());
      setNewSecName('');
    } finally {
      setIsAddingSec(false);
    }
  };

  const handleSaveEditSector = async (id: string) => {
    if (!editSecName.trim() || isSavingSec) return;
    setIsSavingSec(true);
    try {
      await onUpdateSector(id, editSecName.trim());
      setEditingSecId(null);
      setEditSecName('');
    } finally {
      setIsSavingSec(false);
    }
  };

  return (
    <div className="flex flex-col h-full gap-4 overflow-hidden">
      {/* Barra de control superior: Buscador + Selector de Vista + Resumen */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card border rounded-xl p-3 shrink-0 shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar categorías o sectores..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 h-9 bg-background text-xs md:text-sm"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          {/* Segmented Control */}
          <div className="flex items-center bg-muted/60 p-1 rounded-lg border text-xs">
            <button
              type="button"
              onClick={() => setActiveView('all')}
              className={cn(
                'px-2.5 py-1 rounded-md font-medium transition-all',
                activeView === 'all'
                  ? 'bg-background text-foreground shadow-xs font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Ambos ({categorias.length + sectores.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveView('categorias')}
              className={cn(
                'px-2.5 py-1 rounded-md font-medium transition-all flex items-center gap-1.5',
                activeView === 'categorias'
                  ? 'bg-background text-primary shadow-xs font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Layers className="h-3.5 w-3.5" />
              Categorías ({categorias.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveView('sectores')}
              className={cn(
                'px-2.5 py-1 rounded-md font-medium transition-all flex items-center gap-1.5',
                activeView === 'sectores'
                  ? 'bg-background text-primary shadow-xs font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Building2 className="h-3.5 w-3.5" />
              Sectores ({sectores.length})
            </button>
          </div>
        </div>
      </div>

      {/* Contenedor principal de tarjetas */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        <div
          className={cn(
            'grid gap-6 h-full',
            activeView === 'all'
              ? 'grid-cols-1 lg:grid-cols-2'
              : 'grid-cols-1 max-w-4xl mx-auto'
          )}
        >
          {/* Panel 1: Categorías de Proyectos */}
          {(activeView === 'all' || activeView === 'categorias') && (
            <Card className="flex flex-col h-full border-border/80 shadow-sm overflow-hidden">
              <CardHeader className="pb-3 px-5 border-b bg-muted/20 shrink-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-primary/10 text-primary">
                      <Layers className="h-4 w-4" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-semibold">Categorías de Proyectos</CardTitle>
                      <CardDescription className="text-xs">
                        Clasificación operativa y técnica para proyectos
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="secondary" className="font-mono text-xs">
                    {filteredCategorias.length} de {categorias.length}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="flex-1 min-h-0 flex flex-col p-4 sm:p-5 gap-3 overflow-hidden">
                {/* Input Agregar Categoría */}
                {!isReadOnly && (
                  <div className="flex gap-2 shrink-0">
                    <Input
                      placeholder="Nueva categoría de proyecto..."
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddCategoria()}
                      disabled={isAddingCat}
                      className="h-9 bg-background text-xs md:text-sm"
                    />
                    <Button
                      size="sm"
                      onClick={handleAddCategoria}
                      disabled={!newCatName.trim() || isAddingCat}
                      className="h-9 shrink-0 gap-1.5"
                    >
                      {isAddingCat ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                      <span>Agregar</span>
                    </Button>
                  </div>
                )}

                {/* Lista de Categorías */}
                <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2 custom-scrollbar">
                  {filteredCategorias.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-48 text-center text-muted-foreground p-4 border border-dashed rounded-lg">
                      <Layers className="h-8 w-8 mb-2 opacity-40" />
                      <p className="text-xs md:text-sm font-medium">
                        {searchTerm ? 'No hay categorías que coincidan' : 'No hay categorías creadas'}
                      </p>
                      <p className="text-xs text-muted-foreground/80 mt-0.5">
                        {searchTerm ? 'Intenta con otro término de búsqueda' : 'Agrega una categoría arriba'}
                      </p>
                    </div>
                  ) : (
                    filteredCategorias.map((cat) => {
                      const count = proyectosCountByCategoria[cat.id] || 0;
                      const isEditing = editingCatId === cat.id && !isReadOnly;

                      return (
                        <div
                          key={cat.id}
                          className="group flex items-center justify-between p-2.5 sm:p-3 border rounded-lg bg-card/50 hover:bg-muted/40 transition-colors"
                        >
                          {isEditing ? (
                            <div className="flex items-center gap-2 flex-1 mr-2">
                              <Input
                                value={editCatName}
                                onChange={(e) => setEditCatName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveEditCategoria(cat.id);
                                  if (e.key === 'Escape') setEditingCatId(null);
                                }}
                                className="h-8 text-xs md:text-sm"
                                autoFocus
                                disabled={isSavingCat}
                              />
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 shrink-0"
                                onClick={() => handleSaveEditCategoria(cat.id)}
                                disabled={!editCatName.trim() || isSavingCat}
                                title="Guardar cambios"
                              >
                                {isSavingCat ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-muted-foreground shrink-0"
                                onClick={() => setEditingCatId(null)}
                                disabled={isSavingCat}
                                title="Cancelar"
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center gap-2.5 min-w-0 flex-1 mr-2">
                                <span className="text-xs md:text-sm font-medium text-foreground truncate">
                                  {cat.nombre}
                                </span>
                                {count > 0 ? (
                                  <Badge
                                    variant="outline"
                                    className="bg-primary/10 text-primary border-primary/20 text-[10px] px-1.5 py-0 h-4 font-normal shrink-0"
                                    title={`${count} proyecto${count !== 1 ? 's' : ''} asociado${count !== 1 ? 's' : ''}`}
                                  >
                                    <FolderKanban className="h-2.5 w-2.5 mr-1" />
                                    {count} {count === 1 ? 'proyecto' : 'proyectos'}
                                  </Badge>
                                ) : (
                                  <span className="text-[10px] text-muted-foreground/60 italic shrink-0">
                                    Sin proyectos
                                  </span>
                                )}
                              </div>

                              {!isReadOnly && (
                                <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-muted-foreground hover:text-primary"
                                    onClick={() => {
                                      setEditingCatId(cat.id);
                                      setEditCatName(cat.nombre);
                                    }}
                                    title="Editar nombre"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                    onClick={() => setDeleteCatTarget(cat)}
                                    title="Eliminar categoría"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Panel 2: Sectores Empresariales */}
          {(activeView === 'all' || activeView === 'sectores') && (
            <Card className="flex flex-col h-full border-border/80 shadow-sm overflow-hidden">
              <CardHeader className="pb-3 px-5 border-b bg-muted/20 shrink-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                      <Building2 className="h-4 w-4" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-semibold">Sectores Empresariales</CardTitle>
                      <CardDescription className="text-xs">
                        Clasificación de industria para empresas y clientes
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="secondary" className="font-mono text-xs">
                    {filteredSectores.length} de {sectores.length}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="flex-1 min-h-0 flex flex-col p-4 sm:p-5 gap-3 overflow-hidden">
                {/* Input Agregar Sector */}
                {!isReadOnly && (
                  <div className="flex gap-2 shrink-0">
                    <Input
                      placeholder="Nuevo sector empresarial..."
                      value={newSecName}
                      onChange={(e) => setNewSecName(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddSector()}
                      disabled={isAddingSec}
                      className="h-9 bg-background text-xs md:text-sm"
                    />
                    <Button
                      size="sm"
                      onClick={handleAddSector}
                      disabled={!newSecName.trim() || isAddingSec}
                      className="h-9 shrink-0 gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      {isAddingSec ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                      <span>Agregar</span>
                    </Button>
                  </div>
                )}

                {/* Lista de Sectores */}
                <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2 custom-scrollbar">
                  {filteredSectores.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-48 text-center text-muted-foreground p-4 border border-dashed rounded-lg">
                      <Building2 className="h-8 w-8 mb-2 opacity-40" />
                      <p className="text-xs md:text-sm font-medium">
                        {searchTerm ? 'No hay sectores que coincidan' : 'No hay sectores creados'}
                      </p>
                      <p className="text-xs text-muted-foreground/80 mt-0.5">
                        {searchTerm ? 'Intenta con otro término de búsqueda' : 'Agrega un sector arriba'}
                      </p>
                    </div>
                  ) : (
                    filteredSectores.map((sec) => {
                      const count = empresasCountBySector[sec.id] || 0;
                      const isEditing = editingSecId === sec.id && !isReadOnly;

                      return (
                        <div
                          key={sec.id}
                          className="group flex items-center justify-between p-2.5 sm:p-3 border rounded-lg bg-card/50 hover:bg-muted/40 transition-colors"
                        >
                          {isEditing ? (
                            <div className="flex items-center gap-2 flex-1 mr-2">
                              <Input
                                value={editSecName}
                                onChange={(e) => setEditSecName(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveEditSector(sec.id);
                                  if (e.key === 'Escape') setEditingSecId(null);
                                }}
                                className="h-8 text-xs md:text-sm"
                                autoFocus
                                disabled={isSavingSec}
                              />
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 shrink-0"
                                onClick={() => handleSaveEditSector(sec.id)}
                                disabled={!editSecName.trim() || isSavingSec}
                                title="Guardar cambios"
                              >
                                {isSavingSec ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-muted-foreground shrink-0"
                                onClick={() => setEditingSecId(null)}
                                disabled={isSavingSec}
                                title="Cancelar"
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center gap-2.5 min-w-0 flex-1 mr-2">
                                <span className="text-xs md:text-sm font-medium text-foreground truncate">
                                  {sec.nombre}
                                </span>
                                {count > 0 ? (
                                  <Badge
                                    variant="outline"
                                    className="bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20 text-[10px] px-1.5 py-0 h-4 font-normal shrink-0"
                                    title={`${count} empresa${count !== 1 ? 's' : ''} asociada${count !== 1 ? 's' : ''}`}
                                  >
                                    <Building2 className="h-2.5 w-2.5 mr-1" />
                                    {count} {count === 1 ? 'empresa' : 'empresas'}
                                  </Badge>
                                ) : (
                                  <span className="text-[10px] text-muted-foreground/60 italic shrink-0">
                                    Sin empresas
                                  </span>
                                )}
                              </div>

                              {!isReadOnly && (
                                <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-muted-foreground hover:text-primary"
                                    onClick={() => {
                                      setEditingSecId(sec.id);
                                      setEditSecName(sec.nombre);
                                    }}
                                    title="Editar nombre"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                    onClick={() => setDeleteSecTarget(sec)}
                                    title="Eliminar sector"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Confirmación Eliminar Categoría */}
      <ConfirmDialog
        open={!!deleteCatTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteCatTarget(null);
        }}
        title="Eliminar categoría"
        description={
          deleteCatTarget && (proyectosCountByCategoria[deleteCatTarget.id] || 0) > 0
            ? `Atención: La categoría "${deleteCatTarget.nombre}" está asignada a ${proyectosCountByCategoria[deleteCatTarget.id]} proyecto(s). Si la eliminas, esos proyectos quedarán sin categoría.`
            : `¿Está seguro de eliminar la categoría "${deleteCatTarget?.nombre}"?`
        }
        confirmLabel="Eliminar"
        onConfirm={() => {
          if (deleteCatTarget) onDeleteCategoria(deleteCatTarget.id);
        }}
      />

      {/* Confirmación Eliminar Sector */}
      <ConfirmDialog
        open={!!deleteSecTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteSecTarget(null);
        }}
        title="Eliminar sector"
        description={
          deleteSecTarget && (empresasCountBySector[deleteSecTarget.id] || 0) > 0
            ? `Atención: El sector "${deleteSecTarget.nombre}" está asignado a ${empresasCountBySector[deleteSecTarget.id]} empresa(s). Si lo eliminas, esas empresas quedarán sin sector.`
            : `¿Está seguro de eliminar el sector "${deleteSecTarget?.nombre}"?`
        }
        confirmLabel="Eliminar"
        onConfirm={() => {
          if (deleteSecTarget) onDeleteSector(deleteSecTarget.id);
        }}
      />
    </div>
  );
}
