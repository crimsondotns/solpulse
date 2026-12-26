import { useLayoutEffect, useRef } from "react";
import { CircleX, Unplug, Zap } from "lucide-react";
import { useI18n } from "@/lib/solpulse/i18n";

const ICONS = { leave: Unplug, close: CircleX, buy: Zap };

interface ConfirmProps {
  open: boolean;
  kind: keyof typeof ICONS;
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog(props: ConfirmProps) {
  return props.open ? <OpenDialog {...props} /> : null;
}

/** The browser's own modal: it keeps the focus inside, and gives it back on closing. */
function OpenDialog({ kind, title, body, confirmLabel, onConfirm, onCancel }: ConfirmProps) {
  const { t } = useI18n();
  const box = useRef<HTMLDialogElement>(null);
  // A layout effect closes it while it is still in the page; later the focus could not go back.
  useLayoutEffect(() => {
    const dialog = box.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const Icon = ICONS[kind];
  return (
    <dialog
      ref={box}
      role="alertdialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
      className="confirm"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div className={`confirm-glass is-${kind}`}>
        <Icon strokeWidth={1.5} aria-hidden="true" />
        <h2 id="confirm-title">{title}</h2>
        <p id="confirm-body">{body}</p>
        <button type="button" className="btn-solid" onClick={onConfirm}>
          {confirmLabel}
        </button>
        <button type="button" className="confirm-no" onClick={onCancel}>
          {t.cancel}
        </button>
      </div>
    </dialog>
  );
}
