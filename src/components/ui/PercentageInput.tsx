import * as React from "react";
import { Input } from "./input";

interface PercentageInputProps extends Omit<React.ComponentProps<"input">, 'onChange' | 'value'> {
    value: number;
    onChange: (value: number) => void;
    max?: number;
}

const PercentageInput = React.forwardRef<HTMLInputElement, PercentageInputProps>(
    ({ value, onChange, max = 100, ...props }, ref) => {
        const formatValue = (val: number) => (val === 0 ? "" : String(val));

        const [displayValue, setDisplayValue] = React.useState(formatValue(value));

        React.useEffect(() => {
            setDisplayValue(formatValue(value));
        }, [value]);

        const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
            const rawValue = e.target.value.replace(/[^0-9]/g, "");
            let numericValue = parseInt(rawValue, 10) || 0;
            if (numericValue > max) numericValue = max;

            setDisplayValue(formatValue(numericValue));
            onChange(numericValue);
        };

        return (
            <Input
                {...props}
                ref={ref}
                type="text"
                inputMode="numeric"
                value={displayValue}
                onChange={handleChange}
                placeholder={props.placeholder || "0"}
            />
        );
    }
);

PercentageInput.displayName = "PercentageInput";

export { PercentageInput };
