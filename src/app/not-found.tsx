import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-white px-6 text-center">
      <div className="max-w-sm space-y-4">
        <p className="text-xs font-semibold tracking-widest text-neutral-400 uppercase">
          404
        </p>
        <h1 className="text-2xl font-bold text-neutral-900">
          Página no encontrada
        </h1>
        <p className="text-sm text-neutral-500">
          La ruta que buscas no existe o fue movida.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center rounded-full bg-neutral-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-neutral-800"
          >
            Volver al inicio
          </Link>
        </div>
      </div>
    </main>
  );
}
