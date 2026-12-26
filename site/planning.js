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
  const state = dishes.map((d) => ({ dish: d, next: d.steps.length - 1, placed: new Array(d.steps.length) }));
  const busy = [];

  // Start of the next step that is not done "pendant" another one, or serving time
  const nextMain = (s, i) => {
    for (let k = i + 1; k < s.dish.steps.length; k++) if (!s.dish.steps[k].pendant) return s.placed[k].start;
    return 0;
  };
  // Latest moment the busy part of step i may end: early enough for its own wait,
  // and before the step that follows it in the recipe
  const due = (s, i) => {
    const step = s.dish.steps[i];
    const latest = nextMain(s, i) - (step.pendant ? 0 : step.attente || 0);
    return i + 1 < s.dish.steps.length ? Math.min(latest, s.placed[i + 1].start) : latest;
  };

  for (;;) {
    const ready = state.filter((s) => s.next >= 0).map((s) => ({ s, i: s.next, due: due(s, s.next), actif: s.dish.steps[s.next].actif || 0 }));
    if (!ready.length) break;
    // Latest first; on a tie the short gesture stays closest to the meal
    ready.sort((a, b) => b.due - a.due || a.actif - b.actif);
    const { s, i, due: d, actif } = ready[0];
    const slot = actif > 0 ? latestSlot(busy, actif, d) : { start: d, end: d };
    if (actif > 0) busy.push(slot);
    s.placed[i] = slot;
    s.next--;
  }

  const tasks = state.flatMap((s) =>
    s.dish.steps.map((step, i) => {
      const { start, end } = s.placed[i];
      const waitEnd = step.pendant ? end : nextMain(s, i);
      return { dish: s.dish.id, index: i, start, end, waitEnd, extra: step.pendant ? 0 : waitEnd - end - (step.attente || 0) };
    })
  );
  tasks.sort((a, b) => a.start - b.start || a.end - b.end);

  // What is cooking alone while each step is being done
  for (const t of tasks)
    t.during = [...new Set(tasks.filter((o) => o !== t && o.waitEnd > o.end && o.end <= t.start && t.start < o.waitEnd).map((o) => o.dish))].filter((id) => id !== t.dish);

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
