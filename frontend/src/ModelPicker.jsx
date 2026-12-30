import { useState } from "react";
import Picker from "./Picker";

const levels = ["low", "medium", "high"];

export default function ModelPicker({ models, model, reasoning, level, onLevel, onSelect, disabled }) {
  const labels = reasoning ? ["Low", "Medium", "High"] : ["Brief", "Standard", "Detailed"];
  const index = levels.indexOf(level);
  const title = reasoning ? "Reasoning effort" : "Response detail";

  return (
    <Picker heading="Select model" options={models} value={model}
      onSelect={onSelect} disabled={disabled} detail={labels[index]} upward>
      <div className="picker-setting">
        <label htmlFor="model-level">{title}</label>
      </div>
      <LevelSlider index={index} labels={labels} onLevel={onLevel} />
      <div className="picker-labels" aria-hidden="true">
        {labels.map((label) => <span key={label}>{label}</span>)}
      </div>
    </Picker>
  );
}

function LevelSlider({ index, labels, onLevel }) {
  const [drag, setDrag] = useState(null);
  const max = levels.length - 1;

  function position(event) {
    const { left, width, height } = event.currentTarget.getBoundingClientRect();
    // The thumb travels between the centers of the rounded ends.
    return Math.max(0, Math.min(1, (event.clientX - left - height / 2) / (width - height)));
  }

  return (
    <div className="level-slider" data-dragging={drag !== null}
      style={{ "--position": drag ?? index / max }}>
      <div className="level-rail" aria-hidden="true">
        {levels.map((level) => <i key={level} />)}
        <span className="level-thumb" />
      </div>
      <input id="model-level" type="range" min="0" max={max} step="1"
        value={index} aria-valuetext={labels[index]}
        onChange={(event) => onLevel(levels[event.target.value])}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          event.preventDefault();
          event.currentTarget.focus({ preventScroll: true });
          event.currentTarget.setPointerCapture(event.pointerId);
          setDrag(position(event));
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) setDrag(position(event));
        }}
        onPointerUp={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          setDrag(null);
          onLevel(levels[Math.round(position(event) * max)]);
        }}
        onLostPointerCapture={() => setDrag(null)}
      />
    </div>
  );
}
