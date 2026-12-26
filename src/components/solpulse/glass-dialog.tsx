import { useLayoutEffect, useRef, type ComponentProps } from "react";

/**
 * Frosted glass over the page, open for as long as it is drawn. The browser's own modal: it keeps
 * the focus inside, and gives it back on closing.
 */
export function GlassDialog({
  onClose,
  className = "",
  children,
  ...rest
}: ComponentProps<"dialog"> & { onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  // A layout effect closes it while it is still in the page; later the focus could not go back.
  useLayoutEffect(() => {
    const dialog = box.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      {...rest}
      ref={box}
      className="glass-cover"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.stopPropagation()}
      // Not on click: selecting text and letting go outside would close it.
      onMouseDown={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={`glass ${className}`}>{children}</div>
    </dialog>
  );
}
