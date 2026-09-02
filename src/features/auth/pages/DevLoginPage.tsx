import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signInWithCustomToken } from 'firebase/auth';
import { AlertTriangle } from 'lucide-react';
import { auth } from '@/firebase';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

/**
 * Acceso temporal EXCLUSIVO DE DESARROLLO para poder verificar visualmente el CRM sin OAuth
 * real — este entorno no tiene forma de automatizar el popup de Google/Microsoft. Canjea un
 * custom token (emitido fuera de la app, con la service account del proyecto) por una sesión
 * real de Firebase Auth: es el mismo flujo de autenticación que usa el resto de la app, solo
 * que el token se pega a mano en vez de venir de un popup de OAuth.
 *
 * BORRAR este archivo y su ruta en App.tsx en cuanto termine el desarrollo de Tech Leap — no
 * debe quedar ni como código muerto. El guard de `import.meta.env.DEV` en App.tsx ya evita que
 * la ruta exista en el build de producción (Vite elimina la rama en `npm run build`), pero no
 * es excusa para dejarlo indefinidamente: es un atajo de QA, no una funcionalidad del producto.
 */
export default function DevLoginPage() {
  const [token, setToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await signInWithCustomToken(auth, token.trim());
      navigate('/', { replace: true });
    } catch (err) {
      console.error('Dev login error:', err);
      setError('Token inválido o expirado (duran 1h). Pide uno nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md border-amber-500/40">
        <CardHeader className="space-y-1">
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
            <AlertTriangle className="h-4 w-4" />
            <span className="text-xs font-bold uppercase tracking-wide">Solo desarrollo — temporal</span>
          </div>
          <CardTitle className="text-lg font-bold">Acceso de QA</CardTitle>
          <CardDescription className="text-xs">
            Pega el custom token emitido para la cuenta de QA. No es un formulario de producción.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-3">
            <Textarea
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Custom token..."
              rows={5}
              className="text-xs font-mono"
              required
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
            <Button type="submit" disabled={loading || !token.trim()} className="w-full">
              {loading ? 'Entrando...' : 'Entrar'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
