import { useLayoutEffect, useRef, useState } from "react";
import { companies, exhibits, projects, type ExhibitId } from "./content";

export type Section = ExhibitId | "index" | "help";
const external = { target: "_blank", rel: "noreferrer" };

export function ExhibitPanel({
  section,
  onClose,
  onSelect,
}: {
  section: Section | null;
  onClose: () => void;
  onSelect: (id: Section) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Keep the last page intact through the native dialog's discrete exit.
  const [last, setLast] = useState<Section | null>(null);
  const id = section ?? last;
  const item = exhibits.find((exhibit) => exhibit.id === id);
  const next = item
    ? exhibits[(exhibits.indexOf(item) + 1) % exhibits.length]
    : null;
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!section && dialog.open) dialog.close();
    if (section) {
      setLast(section);
      if (!dialog.open) dialog.showModal();
      dialog.querySelector(".panel-content")?.scrollTo(0, 0);
      dialog
        .querySelector<HTMLElement>("#exhibit-title")
        ?.focus({ preventScroll: true });
    }
  }, [section]);
  return (
    <dialog
      ref={ref}
      inert={!section}
      className="exhibit-panel"
      aria-labelledby="exhibit-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const bounds = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < bounds.left ||
            event.clientX > bounds.right ||
            event.clientY < bounds.top ||
            event.clientY > bounds.bottom
          )
            onClose();
        }
      }}
    >
      {id && (
        <>
          <header className="panel-header">
            {item ? (
              <button onClick={() => onSelect("index")}>← &nbsp;Index</button>
            ) : (
              <span>Nir Tamir</span>
            )}
            <button
              className="panel-close glass"
              aria-label="Close"
              onClick={onClose}
            >
              ×
            </button>
          </header>
          <div className="panel-content">
            <h1 tabIndex={-1} id="exhibit-title">
              {item?.title ?? (id === "index" ? "Index" : "How to explore")}
            </h1>
            {id === "index" && (
              <ol className="directory">
                {exhibits.map((d, i) => (
                  <li key={d.id}>
                    <button aria-label={d.title} onClick={() => onSelect(d.id)}>
                      <small>0{i + 1}</small>
                      {d.title}
                      <span>→</span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
            {id === "help" && (
              <>
                <p className="panel-lead">
                  Pick a landmark to travel there, or tap anywhere on the lake
                  to walk.
                </p>
                <dl>
                  <dt>Move</dt>
                  <dd>WASD, arrows or touch stick</dd>
                  <dt>Run</dt>
                  <dd>Hold Shift or push the stick fully</dd>
                  <dt>Look around</dt>
                  <dd>Drag the scene</dd>
                  <dt>Jump</dt>
                  <dd>Space or the jump button</dd>
                  <dt>Open nearby</dt>
                  <dd>E or the on-screen prompt</dd>
                  <dt>Return home</dt>
                  <dd>R or the compass</dd>
                  <dt>Index</dt>
                  <dd>I</dd>
                </dl>
                <p>
                  A hint for the curious. Try tapping Nir or stepping through
                  the ring.
                </p>
              </>
            )}
            {id === "about" && (
              <>
                <p className="panel-lead">
                  Hi, I’m Nir. I build interfaces, tools, and little worlds.
                </p>
                <p>
                  I’m a frontend developer from Israel, with a soft spot for
                  thoughtful UI, React, TypeScript, and Solid.js.
                </p>
                <p>
                  I like building small tools for the parts of my day that get
                  repetitive, from navigating routes in VS Code to turning my
                  Obsidian notes into slides.
                </p>
                <p>
                  When I need a break from tools, I make things like a sleeping
                  dog you can listen to in 3D.
                </p>
                <a
                  className="panel-link"
                  href="https://www.nirtamir.com/about"
                  {...external}
                >
                  A little more about me <span>↗</span>
                </a>
              </>
            )}
            {id === "projects" && (
              <>
                <p className="panel-lead">
                  Games, stories and tools for developers.
                </p>
                <div className="project-list">
                  {projects.map((project) => (
                    <a key={project.title} href={project.href} {...external}>
                      <small>{project.kind}</small>
                      <h2>
                        {project.title}
                        <span>↗</span>
                      </h2>
                      <p>{project.description}</p>
                    </a>
                  ))}
                </div>
              </>
            )}
            {id === "skills" && (
              <>
                <p className="panel-lead">
                  The tools I reach for when building interfaces and 3D
                  experiences.
                </p>
                <h2>Interfaces</h2>
                <div className="tool-tags">
                  {[
                    "TypeScript",
                    "React",
                    "Solid.js",
                    "Next.js",
                    "Tailwind CSS",
                  ].map((name) => (
                    <span key={name}>{name}</span>
                  ))}
                </div>
                <h2>Little worlds</h2>
                <div className="tool-tags">
                  {[
                    "Three.js",
                    "React Three Fiber",
                    "Animation",
                    "Interaction design",
                  ].map((name) => (
                    <span key={name}>{name}</span>
                  ))}
                </div>
                <h2>Everyday craft</h2>
                <div className="tool-tags">
                  {[
                    "WebStorm",
                    "Git",
                    "Obsidian",
                    "Developer experience",
                    "Open source",
                  ].map((name) => (
                    <span key={name}>{name}</span>
                  ))}
                </div>
                <p>
                  I care about expressive interfaces and code that stays easy to
                  work with.
                </p>
              </>
            )}
            {id === "career" && (
              <>
                <p className="panel-lead">
                  Some of the teams I’ve built software with.
                </p>

                <ol className="career-list">
                  {companies.map((company, index) => (
                    <li key={company}>
                      <span>{(index + 1).toString().padStart(2, "0")}</span>
                      <h2>{company}</h2>
                    </li>
                  ))}
                </ol>
                <a
                  className="panel-link"
                  href="https://www.linkedin.com/in/nirtamir2"
                  {...external}
                >
                  The full story on LinkedIn <span>↗</span>
                </a>
              </>
            )}
            {id === "notes" && (
              <>
                <p className="panel-lead">
                  I share what I learn while building for the web.
                </p>
                <p>
                  I write about frontend development, tools, and the ideas I’m
                  exploring. I also give talks on React, TypeScript, and
                  bringing 3D to the web.
                </p>
                <a
                  className="panel-link"
                  href="https://www.nirtamir.com/articles"
                  {...external}
                >
                  Read my articles <span>↗</span>
                </a>
                <a
                  className="panel-link"
                  href="https://www.nirtamir.com/talks"
                  {...external}
                >
                  Watch a talk <span>↗</span>
                </a>
                <a
                  className="panel-link"
                  href="https://nirtamir.substack.com"
                  {...external}
                >
                  Notes in your inbox <span>↗</span>
                </a>
              </>
            )}
            {id === "contact" && (
              <>
                <p className="panel-lead">Have an idea? I’d love to hear it.</p>
                <p>
                  I’m especially interested in playful interfaces, frontend
                  tooling and 3D on the web.
                </p>
                <a
                  className="panel-link"
                  href="https://www.linkedin.com/in/nirtamir2"
                  {...external}
                >
                  Connect on LinkedIn <span>↗</span>
                </a>
                <a
                  className="panel-link"
                  href="https://github.com/nirtamir2"
                  {...external}
                >
                  Find me on GitHub <span>↗</span>
                </a>
                <a
                  className="panel-link"
                  href="https://twitter.com/NirTamir"
                  {...external}
                >
                  Say hello on X <span>↗</span>
                </a>
              </>
            )}
          </div>
          {next && (
            <footer className="panel-footer">
              <button onClick={onClose}>Done</button>
              <button onClick={() => onSelect(next.id)}>
                {next.title} &nbsp;→
              </button>
            </footer>
          )}
        </>
      )}
    </dialog>
  );
}
