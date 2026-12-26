// Timeline for cooking several dishes at once, shared by the tests (Node) and the page.
//
// A dish is { id, steps: [{ actif, attente, pendant }] }, durations in minutes:
//   actif   : the cook is busy
//   attente : it then cooks or rests alone, for at least that long
//   pendant : the step is done during the wait of the step before it (grilling the
//             sausages while the stew simmers)
// Times are minutes before serving: 0 is "à table", -90 is an hour and a half earlier.
//
// One cook, so busy times never overlap. The plan is built backwards from the meal:
// each step is placed as late as it can be, and the waits of one dish are where the
// steps of the others go. When two steps want the same moment, one moves earlier and
// its wait gets a little longer than the recipe says (reported as `extra`).

// Latest free slot of `length` minutes ending at or before `due`
function latestSlot(busy, length, due) {
  let end = due;
  for (;;) {
    const clash = busy.find((b) => b.start < end && b.end > end - length);
    if (!clash) return { start: end - length, end };
    end = clash.start;
  }
}

export function plan(dishes) {
  // A dish is one thread of steps, unless its steps say otherwise: steps that share
  // `etage` and `fil` form a thread, the threads of one `etage` run side by side (the
  // broth simmers while the eggs marinate), and an `etage` is over before the next begins.
  const placed = new Map(dishes.map((d) => [d, new Array(d.steps.length)]));
  const threads = [];
  for (const d of dishes) {
    const own = new Map();
    d.steps.forEach((step, i) => {
      const key = `${step.etage ?? 0}/${step.fil ?? 0}`;
      if (!own.has(key)) own.set(key, { dish: d, stage: step.etage ?? 0, steps: [], next: 0, base: null });
      own.get(key).steps.push(i);
    });
    const stages = [...new Set([...own.values()].map((t) => t.stage))].sort((a, b) => a - b);
    for (const t of own.values()) {
      t.after = [...own.values()].filter((o) => o.stage === stages[stages.indexOf(t.stage) + 1]);
      t.next = t.steps.length - 1;
      threads.push(t);
    }
  }
  const busy = [];
  const at = (t, k) => placed.get(t.dish)[t.steps[k]];
  const step = (t, k) => t.dish.steps[t.steps[k]];

  // Start of the next step of the thread that is not done "pendant" another one;
  // after the last one: the start of the next stage of the dish, or serving time
  const nextMain = (t, k) => {
    for (let n = k + 1; n < t.steps.length; n++) if (!step(t, n).pendant) return at(t, n).start;
    return t.base;
  };
  // Latest moment the busy part of a step may end: early enough for its own wait,
  // and before the step that follows it
  const due = (t, k) => {
    const latest = nextMain(t, k) - (step(t, k).pendant ? 0 : step(t, k).attente || 0);
    return k + 1 < t.steps.length ? Math.min(latest, at(t, k + 1).start) : latest;
  };

  for (;;) {
    // A thread can be placed once everything that comes after it in its dish is placed
    const open = threads.filter((t) => t.next >= 0 && t.after.every((o) => o.next < 0));
    if (!open.length) break;
    for (const t of open) t.base ??= t.after.length ? Math.min(...t.after.map((o) => at(o, 0).start)) : 0;
    const ready = open.map((t) => ({ t, due: due(t, t.next), actif: step(t, t.next).actif || 0 }));
    // Latest first; on a tie the short gesture stays closest to the meal
    ready.sort((a, b) => b.due - a.due || a.actif - b.actif);
    const { t, due: d, actif } = ready[0];
    const slot = actif > 0 ? latestSlot(busy, actif, d) : { start: d, end: d };
    if (actif > 0) busy.push(slot);
    placed.get(t.dish)[t.steps[t.next]] = slot;
    t.next--;
  }

  const tasks = threads.flatMap((t) =>
    t.steps.map((index, k) => {
      const { start, end } = at(t, k);
      const s = step(t, k);
      const waitEnd = s.pendant ? end : nextMain(t, k);
      return { dish: t.dish.id, index, start, end, waitEnd, attente: s.pendant ? 0 : s.attente || 0, extra: s.pendant ? 0 : waitEnd - end - (s.attente || 0) };
    })
  );
  tasks.sort((a, b) => a.start - b.start || a.end - b.end || a.index - b.index);

  // What is cooking alone, in another dish, while each step is being done
  for (const t of tasks)
    t.during = [...new Set(tasks.filter((o) => o.dish !== t.dish && o.attente > 0 && o.end <= t.start && t.start < o.waitEnd).map((o) => o.dish))];

  return { tasks, start: tasks.length ? Math.min(...tasks.map((t) => t.start)) : 0 };
}

// 1070 -> "17 h 50" (unbreakable spaces); minutes since midnight, wrapped to the same day
export function clock(minutes) {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${Math.floor(m / 60)}\u00a0h\u00a0${String(m % 60).padStart(2, "0")}`;
}

// 140 -> "2 h 20", 45 -> "45 min"
export function duration(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}\u00a0h${m ? "\u00a0" + String(m).padStart(2, "0") : ""}` : `${m}\u00a0min`;
}
