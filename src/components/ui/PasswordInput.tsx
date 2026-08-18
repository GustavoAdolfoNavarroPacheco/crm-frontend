import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "./input";
import { cn } from "@/lib/utils";

type PasswordInputProps = Omit<React.ComponentProps<"input">, 'type'>;

/**
 * Input de contraseña con toggle para mostrar/ocultar. Reutiliza el <Input>
 * base, así que hereda tamaños, bordes, focus y estados disabled del sistema
 * de diseño; solo añade espacio a la derecha para el botón del ojo.
 */
const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
    ({ className, disabled, ...props }, ref) => {
        const [visible, setVisible] = React.useState(false);
        const Icon = visible ? EyeOff : Eye;

        return (
            <div className="relative">
                <Input
                    {...props}
                    ref={ref}
                    disabled={disabled}
                    type={visible ? "text" : "password"}
                    className={cn("pr-9", className)}
                />
                <button
                    type="button"
                    onClick={() => setVisible((v) => !v)}
                    disabled={disabled}
                    aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
                    aria-pressed={visible}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <Icon className="h-4 w-4" />
                </button>
            </div>
        );
    }
);

PasswordInput.displayName = "PasswordInput";

export { PasswordInput };
