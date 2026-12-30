import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";

const checks = [
  ["backend", "Backend", "Application API"],
  ["cloudflare", "Cloudflare", "Workers AI model catalog access"],
  ["database", "Usage database", "Checks access to the local SQLite totals for today’s tokens, neurons and quota status."],
];

function tone(status) {
  if (["Online", "Connected", "Ready"].includes(status)) return "green";
  if (["Offline", "Unauthorized", "Unavailable"].includes(status)) return "red";
  return "yellow";
}

export default function HealthStatus({ apiUrl }) {
  const [expanded, setExpanded] = useState(true);
  const [health, setHealth] = useState({});

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function refresh() {
      try {
        const response = await fetch(`${apiUrl}/health`, {
          cache: "no-store",
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (controller.signal.aborted) return;
        setHealth(data);
      } catch (error) {
        if (controller.signal.aborted) return;
        setHealth({
          backend: error.name === "TimeoutError" ? "Timeout" : "Offline",
          cloudflare: "Unknown",
          database: "Unknown",
        });
      }
      timer = setTimeout(refresh, 15000);
    }
    refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [apiUrl]);

  return (
    <section className="health" aria-label="System status" aria-live="polite">
      <button className="health-toggle" aria-expanded={expanded} aria-controls="health-details"
        onClick={() => setExpanded(!expanded)}>
        System status
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <div className="health-collapse" aria-hidden={!expanded}>
        <div id="health-details">
          {checks.map(([key, label, description]) => {
            const status = health[key] ?? "Checking";
            return (
              <div className="health-row" key={key} title={description}>
                <span>{label}</span>
                <span className={`health-value ${tone(status)}`}>{status}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
