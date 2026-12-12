(() => {
  // The two ISO timestamps in the invitation include the Korean UTC offset.
  const eventDate = document.querySelector('.event-date');
  const startsAt = Date.parse(eventDate.dateTime);
  const thanksAt = Date.parse(eventDate.dataset.thanksAt);
  const countdown = document.querySelector('#countdown');
  const started = document.querySelector('#event-started');
  const thanks = document.querySelector('#event-thanks');
  const dock = document.querySelector('#countdown-dock');
  const hero = document.querySelector('.hero');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const digits = ['days', 'hours', 'minutes', 'seconds'].map(unit =>
    document.querySelectorAll(`[data-time="${unit}"]`)
  );
  let heroPassed = false;
  let timer;
  let currentPanel;

  // Keep the two secondary labels in step with the cover.
  const day = eventDate.querySelector('.date-primary').textContent;
  const time = eventDate.querySelector('.date-secondary strong').textContent;
  dock.querySelector('.dock-date').textContent = `${day} ${time}`;
  const ticketDate = document.querySelector('.draw-ticket-stub span');
  if (ticketDate) ticketDate.textContent = eventDate.dateTime.slice(5, 10).replace('-', '.');

  function syncDock() {
    const visible = heroPassed && !countdown.hidden;
    if (visible === dock.classList.contains('is-visible')) return;
    if (visible) dock.hidden = false;
    dock.inert = !visible;
    dock.classList.toggle('is-visible', visible);
    document.body.classList.toggle('has-countdown-dock', visible);
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      const last = entries.at(-1);
      heroPassed = !last.isIntersecting && last.boundingClientRect.bottom <= 0;
      syncDock();
    }).observe(hero);
  } else {
    const checkHero = () => {
      heroPassed = hero.getBoundingClientRect().bottom <= 0;
      syncDock();
    };
    window.addEventListener('scroll', checkHero, { passive: true });
    window.addEventListener('resize', checkHero);
    checkHero();
  }

  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      if (!dock.hidden) document.body.style.setProperty('--dock-height', dock.offsetHeight + 'px');
    }).observe(dock);
  }

  function renderDigits(seconds) {
    const values = [
      Math.floor(seconds / 86400),
      Math.floor(seconds / 3600) % 24,
      Math.floor(seconds / 60) % 60,
      seconds % 60,
    ];
    const animate = !countdown.hidden && !reducedMotion.matches;
    digits.forEach((cells, index) => {
      const value = String(values[index]).padStart(2, '0');
      for (const cell of cells) {
        if (cell.textContent === value) continue;
        cell.textContent = value;
        if (animate && (heroPassed ? dock : countdown).contains(cell)) {
          cell.animate?.(
            [{ transform: 'translateY(0.25em)', opacity: 0.52 }, { transform: 'translateY(0)', opacity: 1 }],
            { duration: 260, easing: 'cubic-bezier(0.2, 0.75, 0.35, 1)' },
          );
        }
      }
    });
  }

  function update() {
    clearTimeout(timer);
    if (document.hidden) return;
    const now = Date.now();
    const remaining = startsAt - now;
    let panel = thanks;
    if (remaining > 0) {
      panel = countdown;
      renderDigits(Math.ceil(remaining / 1000));
      timer = setTimeout(update, remaining % 1000 || 1000);
    } else if (now < thanksAt) {
      panel = started;
      timer = setTimeout(update, thanksAt - now);
    }
    if (panel !== currentPanel) {
      if (currentPanel) currentPanel.hidden = true;
      panel.hidden = false;
      currentPanel = panel;
      syncDock();
    }
  }

  document.addEventListener('visibilitychange', update);
  window.addEventListener('pageshow', event => {
    if (event.persisted) update();
  });
  update();
})();
