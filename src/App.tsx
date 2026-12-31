import { useEffect, useRef, useState } from "react";
import { destinations, type Destination } from "./world/travel";
import type { controller } from "./world/controller";
import { ExhibitPanel, type Section } from "./gallery/ExhibitPanel";
import "./gallery/gallery.css";

const icons = {
  index: <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />,
  help: (
    <>
      <circle cx="12" cy="12" r="9.2" />
      <path d="M9.4 9a2.62 2.62 0 1 1 4 2.3c-.8.5-1.4 1-1.4 2.2M12 17v.1" />
    </>
  ),
  expand: <path d="M3.5 9V4h5M15.5 4h5v5M3.5 15v5h5M15.5 20h5v-5" />,
  shrink: <path d="M9 4v5H4M15 4v5h5M4 15h5v5M20 15h-5v5" />,
  mouse: (
    <>
      <rect x="5" y="2" width="14" height="20" rx="7" />
      <path d="M12 7v4" />
    </>
  ),
  jump: <path d="m5 11 7-7 7 7M12 5v14M5 21h14" />,
  arrow: <path d="M6 18 18 6M7.5 6H18v10.5" />,
};
function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      width="18"
      height="18"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[name]}
    </svg>
  );
}

export function App() {
  const stage = useRef<HTMLElement>(null);
  const world = useRef<ReturnType<typeof controller> | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [section, setSection] = useState<Section | null>(null);
  const [near, setNear] = useState<Destination>();
  const [message, setMessage] = useState("");
  const [full, setFull] = useState(false);
  const paused = useRef(false);
  const failed = status === "error";

  useEffect(() => {
    if (failed) return;
    const root = stage.current!;
    const abort = new AbortController();
    function fail() {
      if (!abort.signal.aborted) {
        setNear(undefined);
        setMessage("");
        setStatus("error");
      }
    }
    // WebKit can download a preloaded GLB twice. Fetch the bytes once, in
    // parallel with Three, after the StrictMode setup and cleanup cycle.
    async function start() {
      if (abort.signal.aborted) return;
      const [{ controller }, model] = await Promise.all([
        import("./world/controller"),
        fetch("/traveler.glb", { signal: abort.signal }).then((response) => {
          if (!response.ok) throw new Error("Avatar unavailable");
          return response.arrayBuffer();
        }),
      ]);
      if (abort.signal.aborted) return;
      world.current = controller({
        model,
        canvas: root.querySelector("canvas")!,
        compass: root.querySelector(".compass svg")!,
        joystick: root.querySelector(".joystick")!,
        markers: Array.from(root.querySelectorAll(".marker")),
        fail,
        open: setSection,
        ready: () => setStatus("ready"),
        approach: setNear,
        hint: setMessage,
      });
      world.current.pause(paused.current);
    }
    queueMicrotask(() => {
      start().catch(fail);
    });
    return () => {
      abort.abort();
      world.current?.dispose();
      world.current = null;
    };
  }, [failed]);
  useEffect(() => {
    paused.current = !!section;
    world.current?.pause(!!section);
  }, [section]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 3200);
    return () => clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement);
    function key(e: KeyboardEvent) {
      document.body.dataset.input = "keyboard";
      if (section || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.key.toLowerCase() === "i") setSection("index");
      if (e.key === "?" && !failed) setSection("help");
    }
    const pointer = () => {
      document.body.dataset.input = "pointer";
    };
    document.addEventListener("fullscreenchange", sync);
    window.addEventListener("keydown", key, true);
    window.addEventListener("pointerdown", pointer, true);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("pointerdown", pointer, true);
    };
  }, [section, failed]);
  function home() {
    world.current?.reset();
    stage.current?.querySelector("canvas")?.focus({ preventScroll: true });
  }
  function fullscreen() {
    const task = full
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
    task.catch(() => setMessage("Full screen is unavailable in this browser"));
  }
  const location = near ? destinations.indexOf(near) + 2 : 1;
  return (
    <main className="app" ref={stage} data-status={status}>
      {!failed && (
        <canvas
          tabIndex={0}
          aria-label="Explore Nir Tamir’s portfolio. Move with WASD, jump with Space, or press I for the index."
        />
      )}
      <div className="vignette" />
      <header className="bar">
        <button
          className="identity"
          aria-label={
            failed ? "About Nir Tamir" : "Nir Tamir · Return to the atrium"
          }
          onClick={failed ? () => setSection("about") : home}
        >
          <img width="33" height="30" src="/mark.svg" alt="" />
          Nir Tamir
        </button>
        <nav aria-label="Portfolio">
          {!failed && (
            <button
              className="round glass"
              title="Controls (?)"
              aria-label="Controls"
              onClick={() => setSection("help")}
            >
              <Icon name="help" />
            </button>
          )}
          {document.fullscreenEnabled && (
            <button
              className="round glass fullscreen"
              title={full ? "Exit full screen" : "Full screen"}
              aria-label={full ? "Exit full screen" : "Full screen"}
              onClick={fullscreen}
            >
              <Icon name={full ? "shrink" : "expand"} />
            </button>
          )}
          <button className="index glass" onClick={() => setSection("index")}>
            <Icon name="index" />
            Index
          </button>
        </nav>
      </header>
      {failed ? (
        <section className="fallback">
          <h1>Nir Tamir</h1>
          <p>
            3D is unavailable here. You can still browse the full portfolio.
          </p>
          <button className="glass" onClick={() => setSection("index")}>
            Open index
          </button>
          <button onClick={() => setStatus("loading")}>Retry 3D</button>
        </section>
      ) : (
        <>
          {status === "loading" && (
            <div className="loading" role="status">
              Entering the atrium…
            </div>
          )}
          <div className="world-ui">
            {destinations.map((d) => (
              <button
                className="marker"
                key={d.id}
                aria-label={"Travel to " + d.title}
                onClick={(e) =>
                  e.detail === 0 ? setSection(d.id) : world.current?.travel(d)
                }
              >
                <span className="glass">
                  {d.title} <Icon name="arrow" />
                </span>
                <i />
              </button>
            ))}
            <div className="location" aria-live="polite">
              <div className="ordinal" aria-hidden="true">
                0{location}
                <span>
                  <b style={{ width: location * 25 + "%" }} />
                </span>
                04
              </div>
              <h1>{near?.title ?? "The Atrium"}</h1>
            </div>
            <div className="hud">
              {near ? (
                <button
                  className="open glass"
                  onClick={() => setSection(near.id)}
                >
                  Open {near.title}
                  <kbd>E</kbd>
                </button>
              ) : (
                <button
                  className="instructions"
                  onClick={() => setSection("help")}
                  aria-label="Show movement controls"
                >
                  <span>
                    <span className="keys">
                      {[..."WASD"].map((k) => (
                        <kbd key={k}>{k}</kbd>
                      ))}
                    </span>
                    Move
                  </span>
                  <span>
                    <kbd className="space">Space</kbd>Jump
                  </span>
                  <span>
                    <Icon name="mouse" />
                    Drag to look
                  </span>
                </button>
              )}
            </div>
            <button
              className="compass"
              aria-label="Return to the atrium"
              title="Return to the atrium (R)"
              onClick={home}
            >
              <svg aria-hidden="true" viewBox="-40 -40 80 80">
                <circle
                  r="30"
                  stroke="#fff"
                  strokeOpacity=".19"
                  fill="none"
                  strokeWidth=".65"
                />
                {Array.from({ length: 60 }, (_, i) => (
                  <path
                    key={i}
                    transform={`rotate(${i * 6})`}
                    d={i % 5 ? "M0 -27v2.5" : "M0 -28v6"}
                    stroke="currentColor"
                    opacity={i % 5 ? 0.37 : 0.92}
                    strokeWidth=".9"
                  />
                ))}
                <path d="M0-18 5 5 0 2-5 5Z" fill="#fff" />
                <path d="M0 17 4 8 0 5-4 8Z" fill="#aaaabe" />
                <text
                  y="-33"
                  textAnchor="middle"
                  fontSize="9"
                  fill="currentColor"
                >
                  N
                </text>
              </svg>
            </button>
            <button
              className="joystick glass"
              aria-label="Drag to move"
              tabIndex={-1}
            >
              <i />
            </button>
            <button
              className="jump glass"
              onClick={() => world.current?.jump()}
              aria-label="Jump"
            >
              <Icon name="jump" />
            </button>
          </div>
        </>
      )}
      {message && (
        <div role="status" className="hint glass">
          {message}
        </div>
      )}
      <ExhibitPanel
        section={section}
        onClose={() => setSection(null)}
        onSelect={setSection}
      />
    </main>
  );
}
