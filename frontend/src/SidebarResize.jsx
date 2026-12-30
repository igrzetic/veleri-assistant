import { useState } from "react";

export default function SidebarResize({ open, children }) {
  const [width, setWidth] = useState(() => {
    try {
      return Number(localStorage.getItem("sidebar-width")) || 270;
    } catch {
      return 270;
    }
  });

  function resize(value) {
    const next = Math.max(230, Math.min(640, window.innerWidth - 420, value));
    setWidth(next);
    try {
      localStorage.setItem("sidebar-width", String(next));
    } catch {
      // Resizing still works without persistent storage.
    }
  }

  return (
    <div className="sidebar-shell" inert={!open} style={{ "--width": width + "px" }}>
      <div className="sidebar-viewport">
        <aside className="sidebar" id="sidebar">
          {children}
        </aside>
      </div>
      <div role="separator" aria-label="Sidebar width" aria-orientation="vertical"
        aria-valuemin={230} aria-valuemax={640} aria-valuenow={width} tabIndex={0}
        className="sidebar-resize"
        onPointerDown={(event) => {
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) resize(event.clientX);
        }}
        onDoubleClick={() => resize(270)}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            resize(width + (event.key === "ArrowRight" ? 20 : -20));
          }
        }}
      />
    </div>
  );
}
