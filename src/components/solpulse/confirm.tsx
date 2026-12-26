import { CircleX, KeyRound, Trash2, Unplug, Zap } from "lucide-react";
import { useI18n } from "@/lib/solpulse/i18n";
import { GlassDialog } from "./glass-dialog";

const ICONS = { leave: Unplug, close: CircleX, remove: Trash2, replace: KeyRound, buy: Zap };

interface ConfirmProps {
  open: boolean;
  kind: keyof typeof ICONS;
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  kind,
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
}: ConfirmProps) {
  const { t } = useI18n();
  if (!open) return null;
  const Icon = ICONS[kind];
  return (
    <GlassDialog
      role="alertdialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
      className={`confirm is-${kind}`}
      onClose={onCancel}
    >
      <Icon strokeWidth={1.5} aria-hidden="true" />
      <h2 id="confirm-title">{title}</h2>
      <p id="confirm-body">{body}</p>
      <button type="button" className="btn-solid" onClick={onConfirm}>
        {confirmLabel}
      </button>
      <button type="button" className="btn-soft" onClick={onCancel}>
        {t.cancel}
      </button>
    </GlassDialog>
  );
}
