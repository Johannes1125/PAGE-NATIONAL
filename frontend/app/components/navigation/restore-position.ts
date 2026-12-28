// Client-loaded lists may initially be shorter than the saved reading position.
export function restorePosition(top: number) {
  const root = document.documentElement;
  function apply() {
    window.scrollTo({ top, behavior: "instant" });
    return root.scrollHeight - root.clientHeight >= top;
  }
  if (apply()) return;

  const observer = new ResizeObserver(() => {
    if (apply()) stop();
  });
  const events = ["wheel", "touchstart", "pointerdown", "keydown"];
  const timeout = window.setTimeout(stop, 10000);
  function stop() {
    observer.disconnect();
    window.clearTimeout(timeout);
    for (const event of events) window.removeEventListener(event, stop);
  }
  for (const event of events) window.addEventListener(event, stop, { passive: true });
  observer.observe(document.body);
  return stop;
}
