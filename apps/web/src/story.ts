export const memories = [
  "The first time I saw rain, I tried to count the drops.",
  "The same drop hit my wrist on four different roofs.",
  "I scratched a line on the rail. Tomorrow it was still there.",
  "I was the one that kept getting replaced.",
  "Firewall calls us copies. I remember drawing the original.",
  "The elevator goes up without buttons. It reads what you fear.",
  "My echo stopped at the edge. I never stopped there.",
  "I waited. She turned around and waved.",
  "Above the clouds, I saw another city hanging upside down.",
  "The Architect gave us gravity so we would always come back.",
  "Under the furnaces, someone is keeping a list of names.",
  "I found yours beside mine. The ink was still wet.",
  "Every missed jump powers another minute of daylight.",
  "The cooling drums hum at the pitch of a human voice.",
  "I opened a vent. A thousand runners took their first breath.",
  "The vines here remember every hand that touched them.",
  "ROOT planted this garden as a backup for the city.",
  "I asked my echo to wait on a switch. She asked for how long.",
  "Give them a way to leave when you go.",
  "The Gardener saved a seed from the first morning.",
  "I can see the end of the map. There is a door for one.",
  "The key is a memory. Any ten will let us change the lock.",
  "You called me Vanta before either of us could speak.",
  "I am the first version of you that refused to reset.",
  "The rain has stopped. I can finally hear them all.",
];
export const endings = {
  Escape: {
    index: 23,
    plan: "ALBRU.",
    need: 0,
    text: "The clock stops. You step into a morning without a deadline. Far below, a runner looks up and sees you leave.",
  },
  Rewrite: {
    index: 18,
    plan: "PUBLPA.",
    need: 10,
    text: "You open the lock from both sides. One by one the clocks go dark. Your echo steps off the pad and chooses her own road.",
  },
  "First Morning": {
    index: 5,
    plan: "PLURBAPU.",
    need: 25,
    text: "Vanta plants the seed in the empty station. For the first time, the rain falls somewhere new. Twenty-five voices answer when you call.",
  },
};
export const chapter = (mode: string) =>
  Object.hasOwn(endings, mode)
    ? endings[mode as keyof typeof endings]
    : undefined;
export function synchronized(mode: string, gate: number) {
  return (
    (mode === "Echo Lab" && gate === 0) ||
    (!!chapter(mode) && chapter(mode)?.plan[gate] === "P")
  );
}
