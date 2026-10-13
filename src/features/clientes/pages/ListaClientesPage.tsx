import { useNavigate } from 'react-router-dom';
import { Download, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import * as XLSX from 'xlsx';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { ExcelTable } from '@/components/shared/ExcelTable';
import { MenuVistaTabla } from '@/components/shared/tabla/MenuVistaTabla';
import { usePreferenciasTabla } from '@/hooks/usePreferenciasTabla';
import { useData } from '@/contexts/DataContext';
import { Cliente, ColumnConfig } from '@/types';

export default function ListaClientesPage() {
    const navigate = useNavigate();
    const { clientes, empresas, updateCliente, deleteCliente } = useData();
    const vista = usePreferenciasTabla('clientes:tabla:lista-global');

    // Combine client data with company info
    const displayData = clientes.map(cliente => {
        const empresa = empresas.find(e => e.id === cliente.empresaId);
        return {
            ...cliente,
            empresaNombre: empresa ? empresa.nombre : 'No asignada'
        };
    });

    const columns: ColumnConfig<(typeof displayData)[number]>[] = [
        { key: 'empresaNombre', header: 'Empresa', editable: false },
        { key: 'nombre', header: 'Contacto', editable: true },
        { key: 'cargo', header: 'Cargo', editable: true },
        { key: 'celular', header: 'Celular', editable: true },
        { key: 'correo', header: 'Correo', editable: true },
        { key: 'rol', header: 'Rol', editable: true },
        { key: 'observaciones', header: 'Observaciones', editable: true },
    ];

    const handleEdit = (cliente: Cliente) => {
        // Navigate to the company's client page if we want to use the existing dialog logic
        // or we could implement a global edit here. Given the request, we'll keep it simple
        // and allow inline editing via ExcelTable if supported, or just view.
        navigate(`/empresas/${cliente.empresaId}`);
    };

    const handleDelete = (cliente: Cliente) => {
        deleteCliente(cliente.id);
    };

    const handleCellEdit = (rowId: string, key: string, value: unknown) => {
        updateCliente(rowId, { [key]: value } as Partial<Cliente>);
    };

    const handleExportExcel = () => {
        const dataToExport = displayData.map(item => ({
            'Empresa': item.empresaNombre,
            'Contacto': item.nombre || item.contacto || '',
            'Cargo': item.cargo || '',
            'Celular': item.celular || '',
            'Correo': item.correo || '',
            'Rol': item.rol || '',
            'Observaciones': item.observaciones || '',
        }));

        const ws = XLSX.utils.json_to_sheet(dataToExport);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Lista de Clientes");
        XLSX.writeFile(wb, `Lista_Clientes_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    return (
        <div className="space-y-6">
            <Breadcrumb>
                <BreadcrumbList>
                    <BreadcrumbItem>
                        <BreadcrumbPage>Clientes</BreadcrumbPage>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                        <BreadcrumbPage>Lista Global</BreadcrumbPage>
                    </BreadcrumbItem>
                </BreadcrumbList>
            </Breadcrumb>

            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <div className="p-2 bg-primary/10 rounded-full">
                        <Users className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                        <h2 className="text-2xl font-bold text-foreground">
                            Lista de Clientes
                        </h2>
                    </div>
                </div>
                <div className="flex gap-2">
                    <MenuVistaTabla columnas={columns} preferencias={vista} />
                    <Button variant="outline" onClick={handleExportExcel}>
                        <Download className="h-4 w-4 mr-2" />
                        Exportar Excel
                    </Button>
                </div>
            </div>

            <ExcelTable
                data={displayData}
                columns={columns}
                vista={vista}
                onEdit={handleEdit}
                onDelete={handleDelete}
                deleteConfirmTitle="Eliminar cliente"
                deleteConfirmDescription={(cliente) => `¿Está seguro de eliminar el cliente "${cliente.nombre}"?`}
                onCellEdit={handleCellEdit}
            />
        </div>
    );
}
