import { memories, chapter, endings } from "./story";
import { abilities } from "./abilities";
import { upgrade } from "./game";
import { createRoot } from "react-dom/client";
import { useState } from "react";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./style.css";
import {
  init,
  home,
  start,
  resume,
  restart,
  pause,
  action,
  replay,
  watch,
} from "./game";
import { save, ui, show, tone, persist, audio } from "./state";
import { names, worlds, daily } from "./routes";
import { keys, rotate } from "./input";
import { backup, merge, milestones } from "./progress";
import { Network } from "./network";
const number = (i: number) => String(i + 1).padStart(2, "0");
function Touch() {
  return (
    <div className="touch">
      <div
        className="stick"
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (!e.buttons) return;
          const b = e.currentTarget.getBoundingClientRect(),
            x = e.clientX - b.left - b.width / 2,
            y = e.clientY - b.top - b.height / 2;
          ["KeyA", "KeyD", "KeyW", "KeyS", "ShiftLeft"].forEach((k, i) =>
            [x < -14, x > 14, y < -12, y > 12, y < -34][i]
              ? keys.add(k)
              : keys.delete(k),
          );
        }}
        onLostPointerCapture={() => keys.clear()}
      >
        ✥
      </div>
      <div
        className="drag"
        onPointerMove={(e) => {
          if (e.buttons) rotate(e.movementX * 2, e.movementY * 2);
        }}
      />
      <div className="pad">
        {["Space", "Mouse0", "KeyQ", "KeyC", "KeyE", "Escape"].map((k, i) => (
          <button
            key={k}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              keys.add(k);
              action(k);
            }}
            onLostPointerCapture={() => keys.delete(k)}
          >
            {["Jump", "Hook", "Shift", "Slide", "Skill", "Ⅱ"][i]}
          </button>
        ))}
      </div>
    </div>
  );
}
function App() {
  const { page, mode, index, time, score, notice } = ui();
  const [, update] = useState(0),
    refresh = () => {
      persist();
      update((n) => n + 1);
    };
  const [choice, choose] = useState(save.level),
    [back, setBack] = useState("Menu");
  const settings = (from: string) => {
    setBack(from);
    show("Settings");
  };
  const nav = (s: string, fn = () => show(s)) => (
    <button key={s} onClick={fn}>
      {s}
    </button>
  );
  if (page === "Boot") return <aside>Loading physics and skyline…</aside>;
  if (page === "Context lost" || page === "Error")
    return (
      <aside>
        WebGL 2 unavailable. Enable hardware acceleration and reload. {notice}
      </aside>
    );
  if (page === "Play")
    return (
      <>
        <div className="hud">
          <div id="stats" />
          <div id="danger" />
          <div id="style" />
          <b id="time" />
          <div id="hint" />
          <div id="dot" />
          <b id="speed" />
          <div id="phase" />
        </div>
        <Touch />
      </>
    );
  if (page === "Rewind") return <div className="collapse">TIMELINE LOST</div>;
  if (page === "Replay")
    return (
      <footer>
        {nav("Exit", () => show("Results"))}
        <input
          id="seek"
          type="range"
          step=".001"
          max="1"
          onChange={(e) => (replay.time = +e.target.value * time)}
        />
        {nav(replay.speed + "×", () => {
          replay.speed = replay.speed === 2 ? 0.5 : replay.speed * 2;
          update((n) => n + 1);
        })}
        {nav(replay.paused ? "Play" : "Pause", () => {
          replay.paused = !replay.paused;
          update((n) => n + 1);
        })}
        {nav(
          replay.free
            ? "Free • WASD + drag"
            : replay.chase
              ? "Chase"
              : "First person",
          () => {
            if (replay.free) {
              replay.free = false;
              replay.chase = true;
            } else if (replay.chase) replay.chase = false;
            else replay.free = true;
            update((n) => n + 1);
          },
        )}
      </footer>
    );
  return (
    <main
      onClickCapture={() => {
        audio();
        tone(600, 0.06, 0.08, "sine", 850, "interface");
      }}
    >
      {page === "Menu" ? (
        <>
          <header>
            <span>
              <img src="/mark.svg" /> RR &nbsp; / &nbsp; SIMULATION OS
            </span>
            <span>
              <i /> SYSTEM ONLINE &nbsp;{" "}
              <button
                aria-label="Toggle sound"
                onClick={() => {
                  save.volume = save.volume ? 0 : 0.45;
                  refresh();
                }}
              >
                {save.volume ? "▂▄▆" : "MUTE"}
              </button>
            </span>
          </header>
          <section>
            <h1>
              RIFT<em>//</em>
              <br />
              RUNNER
            </h1>
            <p>
              YOU HAVE <strong>60 SECONDS.</strong>
              <br />
              REALITY HAS OTHER PLANS.
            </p>
            <button className="enter" onClick={() => start(save.level)}>
              {save.level ? "Continue" : "Enter Simulation"} <span>⟶</span>
            </button>
            <nav>
              {nav("Game Modes")}
              {nav("Loadout")}
              {nav("Daily Rift", () => start(daily() % 25, "Daily Rift"))}
              {nav("Leaderboards")}
              {nav("Archives")}
              {nav("Settings", () => settings("Menu"))}
            </nav>
          </section>
          <div className="location">
            <small>35°41′ N &nbsp; 139°41′ E</small>
            <h3>
              NEON DISTRICT <em>01</em>
            </h3>
          </div>
          <div className="bottom">
            <span>
              RUNNER_00 &nbsp; <em>///</em> &nbsp; GUEST
            </span>
            {nav("Credits")}
          </div>
        </>
      ) : (
        <article>
          <small>
            RIFT <em>//</em> RUNNER &nbsp; / &nbsp; {number(index)} &nbsp;{" "}
            {names[index]}
          </small>
          <h2>{page === "Results" ? "Rift cleared" : page}</h2>
          {page === "Game Modes" && (
            <>
              <select
                aria-label="Level"
                value={choice}
                onChange={(e) => choose(+e.target.value)}
              >
                {names.map((s, i) => (
                  <option value={i} key={s}>
                    {number(i)} • {worlds[Math.floor(i / 5)]} / {s}
                  </option>
                ))}
              </select>
              {[
                "Campaign",
                "Practice",
                "Time Attack",
                "Ghost Race",
                "Hardcore",
                "Infinite Run",
                "Echo Lab",
              ].map((s) =>
                nav(s, () => start(s === "Echo Lab" ? 0 : choice, s)),
              )}
              {nav("Level Editor")}
              <p>
                Echo Lab • Stand on the violet pad for three seconds. Restart
                and cross the gate as your echo reaches the pad. Ghost Race uses
                your best campaign run. Practice removes the timer. Infinite Run
                links seeded courses.
              </p>
            </>
          )}
          {page === "Level Editor" && (
            <>
              <p>
                Add up to ten rooftops. Each has a gate. Your layout saves
                locally.
              </p>
              <strong>{save.custom}</strong>
              <div className="tiles">
                {[
                  ". Straight",
                  "L Left",
                  "R Right",
                  "A Anchor",
                  "S Slide",
                  "B Fracture",
                  "U Up",
                  "D Down",
                  "P Pad",
                ].map((s) =>
                  nav(s, () => {
                    save.custom = (save.custom + s[0]).slice(0, 10);
                    refresh();
                  }),
                )}
              </div>
              {nav("Undo", () => {
                save.custom = save.custom.slice(0, -1);
                refresh();
              })}
              {save.custom && nav("Play course", () => start(0, "Custom"))}
            </>
          )}
          {page === "Paused" && (
            <>
              {nav("Resume", resume)}
              {nav("Restart", restart)}
              {nav("Settings", () => settings("Paused"))}
              <Guide />
            </>
          )}
          {page === "Deleted" && nav("Retry", () => start(index, mode))}
          {page === "Results" && (
            <>
              <p>
                {time.toFixed(2)} s &nbsp; / &nbsp; {score} points
              </p>
              {mode === "Campaign" && index === 24 && <Endings />}
              {chapter(mode) && (
                <>
                  <h3>{mode}</h3>
                  <p>{chapter(mode)?.text}</p>
                  <Endings />
                </>
              )}
              {mode === "Campaign" &&
                index < 24 &&
                nav("Next level", () => start(index + 1))}
              {mode === "Infinite Run" &&
                nav("Next sector", () => start(index, mode, true))}
              {nav("Retry", restart)}
              {nav("Watch replay", watch)}
              {(mode === "Campaign" || mode === "Daily Rift") && (
                <Network submit />
              )}
            </>
          )}
          {page === "Loadout" && (
            <>
              <p>
                E • Equip one ability. Every five memories reduce cooldowns by
                10% up to 30%. Current bonus {upgrade() * 10}%.
              </p>
              {abilities.map((a, i) => {
                const need = Math.max(0, i - 2),
                  unlocked =
                    Object.keys(save.best).filter((k) => /^\d+$/.test(k))
                      .length >= need;
                return (
                  <button
                    key={a.name}
                    disabled={!unlocked}
                    onClick={() => {
                      save.ability = a.name;
                      refresh();
                    }}
                  >
                    <span style={{ color: unlocked ? a.color : "#aaa" }}>
                      {save.ability === a.name ? "✓ " : ""}
                      {a.name}
                    </span>
                    <small style={{ display: "block" }}>
                      {unlocked
                        ? a.cost +
                          " energy • " +
                          (a.cooldown * (1 - upgrade() * 0.1)).toFixed(1) +
                          " s"
                        : "Clear " + need + " courses"}
                    </small>
                    <span style={{ textTransform: "none", letterSpacing: 0 }}>
                      {a.description}
                    </span>
                  </button>
                );
              })}
              <p>Grapple and echo color</p>
              <input
                type="color"
                value={save.tint}
                onChange={(e) => {
                  save.tint = e.target.value;
                  refresh();
                }}
              />
            </>
          )}
          {page === "Archives" && (
            <>
              <Guide />
              <details>
                <summary>Memories {save.memories.length}/25</summary>
                {save.memories.map((i) => (
                  <p key={i}>
                    {number(i)} • {memories[i]}
                  </p>
                ))}
              </details>
              {save.best[24] && <Endings />}
              {milestones().map(([name, done]) => (
                <div key={name}>
                  {done ? "✓" : "○"} {name}
                </div>
              ))}
              {nav("Export progress", backup)}
              <label>
                Merge progress
                <input
                  type="file"
                  accept=".json"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      merge(JSON.parse(await file.text()));
                      refresh();
                      ui.setState({ notice: "Records merged" });
                    } catch {
                      ui.setState({ notice: "Invalid progress file" });
                    }
                  }}
                />
              </label>
              {Object.entries(save.best).map(([k, v]) => (
                <p key={k}>
                  {k.startsWith("T")
                    ? "Attack • " + names[+k.slice(1)]
                    : names[+k] || k}{" "}
                  / {v.toFixed(2)} s
                </p>
              ))}
            </>
          )}
          {page === "Credits" && (
            <p>
              RIFT//RUNNER • Namanau9
              <br />
              Procedural city and synthesized sound
              <br />
              Three.js • Rapier • React
              <br />
              Barlow Condensed • IBM Plex Mono
            </p>
          )}
          {page === "Leaderboards" && <Network />}
          {page === "Settings" && (
            <>
              {(
                [
                  "volume",
                  "sensitivity",
                  "fov",
                  "music",
                  "effects",
                  "interface",
                  "ambient",
                ] as const
              ).map((k, i) => (
                <label key={k}>
                  {k} {save[k]}
                  <input
                    type="range"
                    min={[0, 0.1, 65][i] ?? 0}
                    max={[1, 3, 110][i] ?? 1}
                    step={[0.05, 0.1, 1][i] ?? 0.05}
                    value={save[k]}
                    onChange={(e) => {
                      save[k] = +e.target.value;
                      refresh();
                    }}
                  />
                </label>
              ))}
              <label>
                Graphics
                <select
                  value={save.quality}
                  onChange={(e) => {
                    save.quality = e.target.value;
                    refresh();
                  }}
                >
                  {["Auto", "Potato", "Low", "Balanced", "High", "Ultra"].map(
                    (s) => (
                      <option key={s}>{s}</option>
                    ),
                  )}
                </select>
              </label>
              {nav(
                "Gloves and wrist timer " + (save.hands ? "ON" : "OFF"),
                () => {
                  save.hands = !save.hands;
                  refresh();
                },
              )}
              {nav("Reduced motion " + (save.reduced ? "ON" : "OFF"), () => {
                save.reduced = !save.reduced;
                refresh();
              })}
              <details>
                <summary>Rebind keys</summary>
                {"KeyW KeyA KeyS KeyD Space ShiftLeft KeyC KeyQ KeyE KeyR"
                  .split(" ")
                  .map((k) => (
                    <button
                      key={k}
                      onKeyDown={(e) => {
                        if (e.code === "Tab") return;
                        e.preventDefault();
                        save.bind[k] = e.code;
                        refresh();
                      }}
                    >
                      {k} → {save.bind[k] || k}
                    </button>
                  ))}
                {nav("Reset keys", () => {
                  save.bind = {};
                  refresh();
                })}
              </details>
            </>
          )}
          {notice && <p>{notice}</p>}
          {page === "Settings" && back === "Paused"
            ? nav("← Pause menu", () => show("Paused"))
            : nav("← Main menu", home)}
        </article>
      )}
    </main>
  );
}
function Endings() {
  return (
    <>
      <p>
        Choose the last timeline. For violet gates, record an echo on the pad
        before crossing.
      </p>
      {Object.entries(endings).map(([name, e]) => (
        <button
          key={name}
          disabled={save.memories.length < e.need}
          onClick={() => start(e.index, name)}
        >
          {save.endings.includes(name) ? "✓ " : ""}
          {name}
          {save.memories.length < e.need
            ? " • " + e.need + " memories required"
            : ""}
        </button>
      ))}
    </>
  );
}
function Guide() {
  return (
    <p>
      WASD move • Mouse look • Space jump or wall jump • Hold Shift sprint, tap
      to dash • C slide • Hold left click to grapple overhead diamonds • Right
      click slow time • Q shift • E ability • R restart with echo • Esc pause.
      Cross every ring in order.
    </p>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
init().catch((e) => {
  console.error(e);
  ui.setState({ page: "Error", notice: String(e) });
});
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker
    .register("/sw.js")
    .catch(() => ui.setState({ notice: "Offline cache unavailable" }));
