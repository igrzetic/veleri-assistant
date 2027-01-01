import { revealPanel } from "./motion";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronUp } from "lucide-react";

export default function Picker({
  heading, options, value, onSelect, disabled, detail, icon, upward = false, children,
}) {
  const name = Object.keys(options).find((key) => options[key] === value);
  const Arrow = upward ? ChevronUp : ChevronDown;
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  useEffect(() => {
    if (!open) return;
    function outside(event) {
      if (!root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  return (
    <div className="picker" ref={root}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          setOpen(false);
          trigger.current.focus();
        }
      }}
    >
      <button type="button" ref={trigger} className="picker-trigger"
        aria-expanded={open} aria-label={`${heading}: ${name ?? "Loading"}${detail ? ", " + detail : ""}`}
        disabled={disabled} onClick={() => setOpen(!open)}>
        {icon}
        <strong>{name ?? "Loading…"}</strong>
        {detail && <span>{detail}</span>}
        <Arrow size={15} />
      </button>
      {open && !disabled && (
        <div ref={revealPanel} className="picker-panel" role="group" aria-label={heading}>
          <div className="picker-heading">{heading}</div>
          {Object.entries(options).map(([label, id]) => (
            <button type="button" key={id} aria-pressed={value === id}
              onClick={() => {
                onSelect(id);
                if (!children) {
                  setOpen(false);
                  trigger.current.focus();
                }
              }}>
              {label}
              {value === id && <Check size={17} />}
            </button>
          ))}
          {children}
        </div>
      )}
    </div>
  );
}
