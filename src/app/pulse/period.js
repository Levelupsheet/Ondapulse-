export function pulseLabel(hour) {
  if (hour < 12) return 'Morning Pulse';
  if (hour < 18) return 'Afternoon Pulse';
  return 'Evening Pulse';
}

if (typeof document !== 'undefined') {
  const labels = document.querySelectorAll('[data-pulse-label]');
  const heading = document.querySelector('[data-pulse-title]');
  function updatePulseLabels() {
    const label = pulseLabel(new Date().getHours());
    for (const element of labels) element.textContent = label;
    if (heading) document.title = label + ' | OndaPulse';
  }
  updatePulseLabels();
  setInterval(updatePulseLabels, 30_000);
  document.addEventListener('visibilitychange', updatePulseLabels);
  window.addEventListener('pageshow', updatePulseLabels);
}
