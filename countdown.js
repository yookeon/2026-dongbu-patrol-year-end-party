const eventDate = document.querySelector('.event-date');
const eventTime = new Date(eventDate.dateTime).getTime();
const thanksTime = Date.parse(eventDate.dataset.thanksAt);
const countdown = document.querySelector('#countdown');
const eventStarted = document.querySelector('#event-started');
const eventThanks = document.querySelector('#event-thanks');
const dock = document.querySelector('#countdown-dock');
const hero = document.querySelector('.hero');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const digitsByUnit = ['days', 'hours', 'minutes', 'seconds']
  .map((unit) => document.querySelectorAll(`[data-time="${unit}"]`));
let countdownTimer;
let dockFrame;

function updateDock() {
  dockFrame = undefined;
  const heroPassed = hero.getBoundingClientRect().bottom <= 0;
  const dockVisible = heroPassed && !countdown.hidden;
  if (dockVisible) dock.hidden = false;
  dock.classList.toggle('is-visible', dockVisible);
  dock.inert = !dockVisible;
  document.body.classList.toggle('has-countdown-dock', dockVisible);
}

function requestDockUpdate() {
  if (dockFrame === undefined) dockFrame = window.requestAnimationFrame(updateDock);
}

window.addEventListener('scroll', requestDockUpdate, { passive: true });
window.addEventListener('resize', requestDockUpdate);
window.addEventListener('load', requestDockUpdate, { once: true });
if ('ResizeObserver' in window) {
  new ResizeObserver(() => {
    if (!dock.hidden) document.body.style.setProperty('--dock-height', dock.offsetHeight + 'px');
  }).observe(dock);
}
requestDockUpdate();

function updateCountdown() {
  window.clearTimeout(countdownTimer);
  const now = Date.now();

  if (now >= eventTime) {
    const showThanks = now >= thanksTime;
    countdown.hidden = true;
    eventStarted.hidden = showThanks;
    eventThanks.hidden = !showThanks;
    requestDockUpdate();
    if (now < thanksTime) countdownTimer = window.setTimeout(updateCountdown, thanksTime - now);
    return;
  }

  const remaining = Math.ceil((eventTime - now) / 1000);
  const values = [
    Math.floor(remaining / 86400),
    Math.floor((remaining % 86400) / 3600),
    Math.floor((remaining % 3600) / 60),
    remaining % 60,
  ];

  digitsByUnit.forEach((digits, index) => {
    const value = String(values[index]).padStart(2, '0');

    for (const digit of digits) {
      if (digit.textContent === value) continue;
      digit.textContent = value;

      if (!countdown.hidden && !reducedMotion.matches && digit.animate && !digit.closest('[hidden], [inert]')) {
        digit.animate(
          [{ transform: 'translateY(0.25em)', opacity: 0.52 }, { transform: 'translateY(0)', opacity: 1 }],
          { duration: 260, easing: 'cubic-bezier(0.2, 0.75, 0.35, 1)' },
        );
      }
    }
  });

  if (countdown.hidden) {
    eventStarted.hidden = true;
    eventThanks.hidden = true;
    countdown.hidden = false;
    requestDockUpdate();
  }
  countdownTimer = window.setTimeout(updateCountdown, Math.max(1, (eventTime - Date.now()) % 1000 || 1000));
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) updateCountdown();
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) updateCountdown();
});
updateCountdown();
