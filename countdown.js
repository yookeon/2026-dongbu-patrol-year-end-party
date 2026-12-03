const eventDate = document.querySelector('.event-date');
const eventTime = new Date(eventDate.dateTime).getTime();
const countdown = document.querySelector('#countdown');
const eventStarted = document.querySelector('#event-started');
const dock = document.querySelector('#countdown-dock');
const hero = document.querySelector('.hero');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const digitsByUnit = ['days', 'hours', 'minutes', 'seconds']
  .map((unit) => document.querySelectorAll(`[data-time="${unit}"]`));
let eventHasStarted = false;
let dockFrame;

function updateDock() {
  dockFrame = undefined;
  const heroPassed = hero.getBoundingClientRect().bottom <= 0;
  const dockVisible = heroPassed && !eventHasStarted;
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
requestDockUpdate();

function updateCountdown() {
  const remaining = Math.ceil((eventTime - Date.now()) / 1000);

  if (remaining <= 0) {
    eventHasStarted = true;
    countdown.hidden = true;
    eventStarted.hidden = false;
    updateDock();
    return;
  }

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

  countdown.hidden = false;
  window.setTimeout(updateCountdown, Math.max(1, (eventTime - Date.now()) % 1000 || 1000));
}

updateCountdown();
