import * as React from "react";
import { Input } from "./input";
import { NUMERIC_LIMITS } from "@/lib/validation";

interface CurrencyInputProps extends Omit<React.ComponentProps<"input">, 'onChange'> {
    value: number;
    onChange: (value: number) => void;
    currency?: "COP" | "USD";
    /** Tope superior; por defecto NUMERIC_LIMITS.montoMaximo (evita overflow/basura tecleada,
     * sin restringir montos grandes legítimos). */
    max?: number;
}

const CurrencyInput = React.forwardRef<HTMLInputElement, CurrencyInputProps>(
    ({ value, onChange, currency = "COP", max = NUMERIC_LIMITS.montoMaximo, ...props }, ref) => {
        const formatValue = (val: number) => {
            if (val === 0) return "";
            return new Intl.NumberFormat(currency === "USD" ? "en-US" : "es-CO", {
                style: "currency",
                currency,
                maximumFractionDigits: 0,
            }).format(val);
        };

        const [displayValue, setDisplayValue] = React.useState(formatValue(value));

        React.useEffect(() => {
            setDisplayValue(formatValue(value));
        }, [value, currency]);

        const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
            const rawValue = e.target.value.replace(/[^0-9]/g, "");
            // Recorta ANTES de parsear a Number: un pegado de 30 dígitos parsea a Infinity (no a
            // NaN), que "|| 0" no atrapa — hay que truncar el string primero.
            const truncated = rawValue.slice(0, String(max).length);
            const numericValue = Math.min(parseInt(truncated, 10) || 0, max);

            setDisplayValue(formatValue(numericValue));
            onChange(numericValue);
        };

        return (
            <Input
                {...props}
                ref={ref}
                value={displayValue}
                onChange={handleTextChange}
                placeholder={props.placeholder || "$ 0"}
            />
        );
    }
);

CurrencyInput.displayName = "CurrencyInput";

export { CurrencyInput };
