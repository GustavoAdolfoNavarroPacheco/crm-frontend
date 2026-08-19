import { useLocation, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    console.error("404: ruta no encontrada:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex flex-col items-center justify-center h-[60vh] gap-4 text-center">
      <FileQuestion className="h-12 w-12 text-muted-foreground/40" />
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-foreground">Página no encontrada</h1>
        <p className="text-sm text-muted-foreground">
          La ruta <span className="font-mono break-all">{location.pathname}</span> no existe o fue movida.
        </p>
      </div>
      <Button onClick={() => navigate('/')}>
        Volver al inicio
      </Button>
    </div>
  );
};

export default NotFound;
