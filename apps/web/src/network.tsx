import { useState } from "react";
import { merge } from "./progress";
import { save, ui } from "./state";
import { samples, challenge, runEvents, dailySeed } from "./game";
import { names, daily } from "./routes";
let token = "",
  revision = 0;
export const authenticated = () => !!token;
export async function api(
  path: string,
  data?: unknown,
  method = data ? "POST" : "GET",
) {
  const r = await fetch(
    (import.meta.env.VITE_API_URL || "http://localhost:8000/api/v1") + path,
    {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: JSON.stringify(data),
    },
  );
  if (!r.ok)
    throw Error(
      "Request failed " +
        r.status +
        (r.status === 409 ? " • check account or cloud revision" : ""),
    );
  return r.json();
}
export function Network({ submit = false }) {
  const [rows, list] = useState<
    { id: number; username: string; time_ms: number; score: number }[]
  >([]);
  const { index, time, score } = ui(),
    [level, setLevel] = useState(index + 1),
    [msg, status] = useState(""),
    [user, setUser] = useState(""),
    [pw, password] = useState("");
  const button = (label: string, fn: () => Promise<string>) => (
    <button
      key={label}
      onClick={() => {
        status("Connecting…");
        fn()
          .then(status)
          .catch((e) => status(String(e)));
      }}
    >
      {label}
    </button>
  );
  if (submit)
    return token ? (
      <>
        {msg ? (
          <p role="status">{msg}</p>
        ) : (
          button("Share unverified run and replay", async () => {
            await api("/runs", {
              level: index + 1,
              time_ms: Math.round(time * 1000),
              score,
              replay: samples(),
              version: 1,
              seed: dailySeed,
              events: runEvents(),
            });
            return "Submitted";
          })
        )}
      </>
    ) : null;
  return (
    <>
      <select
        value={level}
        onChange={(e) => {
          setLevel(+e.target.value);
          status("");
          list([]);
        }}
      >
        {names.map((s, i) => (
          <option key={s} value={i + 1}>
            {s}
          </option>
        ))}
      </select>
      {button("View unverified times", async () => {
        const a = await api("/leaderboards?level=" + level);
        list(a);
        return a.length ? "Select a run to race its ghost" : "No runs yet";
      })}
      {button("Daily Rift rankings", async () => {
        const seed = daily(),
          course = (seed % 25) + 1;
        const a = await api("/leaderboards?level=" + course + "&seed=" + seed);
        setLevel(course);
        list(a);
        return a.length ? "Daily • select a ghost" : "No daily runs yet";
      })}
      {rows.map((r) => (
        <div key={r.id}>
          {button(
            r.username + " • " + r.time_ms / 1000 + "s • " + r.score + " pts",
            async () => {
              const data = await api("/replays/" + r.id);
              challenge(data.level, data.time_ms, data.samples, data.seed);
              return "";
            },
          )}
        </div>
      ))}
      <p>{msg}</p>
      {!token ? (
        <>
          <input
            placeholder="Username"
            value={user}
            onChange={(e) => setUser(e.target.value)}
          />
          <input
            type="password"
            placeholder="Password"
            value={pw}
            onChange={(e) => password(e.target.value)}
          />
          {["login", "register"].map((k) =>
            button(k, async () => {
              token = (
                await api("/auth/" + k, { username: user, password: pw })
              ).token;
              revision = 0;
              password("");
              return "Signed in";
            }),
          )}
        </>
      ) : (
        <>
          {button("Upload progress", async () => {
            revision = (await api("/progress", { revision, data: save }, "PUT"))
              .revision;
            return "Saved";
          })}
          {button("Merge records", async () => {
            const a = await api("/progress");
            revision = a.revision;
            if (a.data?.version === 1) merge(a.data);
            return "Merged";
          })}
          {button("Logout", async () => {
            await api("/auth/logout");
            token = "";
            return "Signed out";
          })}
        </>
      )}
    </>
  );
}
