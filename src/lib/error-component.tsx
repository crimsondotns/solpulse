import { Link, type ErrorComponentProps } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";
import { LangProvider, useI18n } from "@/lib/solpulse/i18n";

function errorMessage(error: unknown): string | null {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return null;
}

export function AppErrorComponent({ error }: ErrorComponentProps) {
  return (
    <LangProvider>
      <ErrorScreen error={error} />
    </LangProvider>
  );
}

function ErrorScreen({ error }: { error: unknown }) {
  const { t, tr } = useI18n();
  const message = errorMessage(error);
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-field px-6 text-center text-ink">
      <span className="text-down" aria-hidden="true">
        <TriangleAlert className="size-10" strokeWidth={1.5} />
      </span>
      <h1 className="text-lg font-medium">{t.errorTitle}</h1>
      <p className="max-w-md text-sm break-words text-pretty text-mute">{message ? tr(message) : t.errorBody}</p>
    </main>
  );
}

export function AppNotFoundComponent() {
  return (
    <LangProvider>
      <NotFoundScreen />
    </LangProvider>
  );
}

function NotFoundScreen() {
  const { t } = useI18n();
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-field px-6 text-center text-ink">
      <h1 className="text-lg font-medium">{t.missingTitle}</h1>
      <Link to="/" className="btn-solid">
        {t.missingBack}
      </Link>
    </main>
  );
}
