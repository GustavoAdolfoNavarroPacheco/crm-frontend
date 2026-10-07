// Niveles de probabilidad de facturación de la Proyección (valor en %, etiqueta y clases de color de cada nivel).
export const PROBABILITIES = [
    { value: 100, label: '100% - Seguro', color: 'bg-green-500', textColor: 'text-green-950 dark:text-green-50', border: 'border-green-500' },
    { value: 80, label: '80% - Muy probable', color: 'bg-lime-500', textColor: 'text-lime-950 dark:text-lime-50', border: 'border-lime-500' },
    { value: 50, label: '50% - Media probabilidad', color: 'bg-yellow-500', textColor: 'text-yellow-950 dark:text-yellow-50', border: 'border-yellow-500' },
    { value: 20, label: '20% - Baja probabilidad', color: 'bg-orange-500', textColor: 'text-orange-950 dark:text-orange-50', border: 'border-orange-500' },
    { value: 0, label: '0% - Sin probabilidad', color: 'bg-red-500', textColor: 'text-red-950 dark:text-red-50', border: 'border-red-500' },
];
