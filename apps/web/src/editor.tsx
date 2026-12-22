import { useState } from "react";
import { api, authenticated } from "./network";
import { save, persist } from "./state";
import { start } from "./game";
import { route } from "./routes";
type Course = {
  id: number;
  name: string;
  plan: string;
  username: string;
  rating: number | null;
  votes: number;
  mine: boolean;
  my_rating: number | null;
};
const parts = [
  ". Straight",
  "L Left",
  "R Right",
  "A Anchor",
  "S Slide",
  "B Fracture",
  "U Up",
  "D Down",
  "P Pad",
];
export function Editor() {
  const [plan, draw] = useState(save.custom),
    [selected, select] = useState(plan.length),
    [name, title] = useState(""),
    [rows, list] = useState<Course[]>([]),
    [msg, status] = useState(""),
    [offset, skip] = useState(0),
    [confirm, remove] = useState(0);
  const { gates } = route(plan);
  function change(next: string, index = next.length) {
    save.custom = next;
    draw(next);
    select(index);
    persist();
  }
  async function request(fn: () => Promise<void>) {
    status("Connecting…");
    try {
      await fn();
    } catch (e) {
      status(String(e));
    }
  }
  async function browse(i = 0) {
    const result = await api("/levels?editor=true&limit=8&offset=" + i);
    skip(i);
    list(result);
    status(result.length ? "Select a community course" : "No more courses");
  }
  return (
    <>
      <p>
        Choose a roof to replace it, or select + to append. Changes save on this
        device.
      </p>
      <div className="track">
        {gates.map((g, i) => (
          <button
            aria-label={"Roof " + (i + 1)}
            key={i}
            style={{
              transform: "translateY(" + (g.x * 2 - g.y * 2) + "px)",
              background:
                selected === i
                  ? "#ff5918"
                  : g.c === "B"
                    ? "#006078"
                    : "#273345",
            }}
            onClick={() => select(i)}
          >
            {g.c === "." ? "→" : g.c}
          </button>
        ))}
        {plan.length < 10 && (
          <button onClick={() => select(plan.length)}>+</button>
        )}
      </div>
      <div className="tiles">
        {parts.map((part) => (
          <button
            key={part}
            onClick={() =>
              change(
                (
                  plan.slice(0, selected) +
                  part[0] +
                  plan.slice(selected + 1)
                ).slice(0, 10),
              )
            }
          >
            {part}
          </button>
        ))}
      </div>
      {plan && (
        <>
          <button
            onClick={() => {
              const i = Math.min(plan.length - 1, selected);
              change(plan.slice(0, i) + plan.slice(i + 1));
            }}
          >
            Remove roof
          </button>
          <button onClick={() => start(0, "Custom")}>Play course</button>
          <input
            value={name}
            maxLength={48}
            placeholder="Course name"
            onChange={(e) => title(e.target.value)}
          />
          <button
            disabled={!name.trim()}
            onClick={() => {
              const k = name.trim();
              save.courses = [
                { name: k, plan },
                ...save.courses.filter((c) => c.name !== k),
              ];
              persist();
              status("Saved " + k);
            }}
          >
            Save named copy
          </button>
          {authenticated() ? (
            <button
              disabled={!name.trim()}
              onClick={() =>
                request(async () => {
                  await api("/levels", { name: name.trim(), plan });
                  await browse();
                  status("Published");
                })
              }
            >
              Publish to community
            </button>
          ) : (
            <p>Sign in under Leaderboards to publish or rate courses.</p>
          )}
        </>
      )}
      {save.courses.map((c) => (
        <button
          key={c.name}
          onClick={() => {
            change(c.plan);
            title(c.name);
          }}
        >
          Load • {c.name}
        </button>
      ))}
      <button onClick={() => request(() => browse())}>Browse community</button>
      <p role="status">{msg}</p>
      {rows.map((c) => (
        <div key={c.id}>
          <button
            onClick={() => {
              change(c.plan);
              title(c.name);
              status("Loaded " + c.name);
            }}
          >
            {c.name} / {c.username} • {c.rating?.toFixed(1) ?? "—"} ★ ({c.votes}
            )
          </button>
          {c.mine ? (
            <button
              onClick={() => {
                if (confirm !== c.id) {
                  remove(c.id);
                  return;
                }
                request(async () => {
                  await api("/levels/" + c.id, undefined, "DELETE");
                  await browse(offset);
                });
              }}
            >
              {confirm === c.id ? "Confirm removal" : "Unpublish"}
            </button>
          ) : (
            authenticated() && (
              <select
                aria-label={"Rate " + c.name}
                value={c.my_rating ?? ""}
                onChange={(e) => {
                  const rating = +e.target.value;
                  request(async () => {
                    await api("/levels/" + c.id + "/rating", { rating }, "PUT");
                    await browse(offset);
                  });
                }}
              >
                <option disabled value="">
                  Rate
                </option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} ★
                  </option>
                ))}
              </select>
            )
          )}
        </div>
      ))}
      {offset > 0 && (
        <button onClick={() => request(() => browse(offset - 8))}>
          Previous
        </button>
      )}
      {rows.length === 8 && (
        <button onClick={() => request(() => browse(offset + 8))}>More</button>
      )}
    </>
  );
}
