(() => {
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = preference.matches;
  const canObserve = 'IntersectionObserver' in window;
  const partners = document.querySelector('.partners');
  const list = partners.querySelector('.partners-list');
  const dock = document.querySelector('#countdown-dock');
  const video = document.querySelector('#staria video');
  const effects = document.querySelectorAll('[data-patrol-effect]');
  const replayDelay = 5300;
  let nearFooter = !canObserve;
  let footerVisible = !canObserve;
  let copy;

  // Cloning an image list can trigger downloads even with loading="lazy".
  // Prepare the second strip just before it enters the viewport.
  function syncPartners() {
    const enabled = !reduced;
    if (enabled && (nearFooter || footerVisible) && !copy) {
      copy = list.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      copy.inert = true;
      list.after(copy);
    }
    if (copy) copy.hidden = !enabled;
    partners.classList.toggle('partners-animated', enabled);
    partners.classList.toggle('partners-running', enabled && footerVisible && !document.hidden);
  }

  if (canObserve) {
    new IntersectionObserver((entries, observer) => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      nearFooter = true;
      observer.disconnect();
      syncPartners();
    }, { rootMargin: '800px 0px' }).observe(partners);
    new IntersectionObserver(entries => {
      footerVisible = entries.at(-1).isIntersecting;
      syncPartners();
    }).observe(partners);
  }

  let rows = [];
  let activeRow;
  let current;
  let replayTimer;
  let replayFrame;
  let refreshFrame;
  let needsLayout = true;

  // Cache document coordinates, grouping adjacent photos on the same line.
  // Scroll updates only compare numbers and never remeasure each photo.
  function measureRows() {
    rows = [];
    const scroll = window.scrollY;
    for (const effect of effects) {
      const kind = effect.dataset.patrolEffect;
      const box = effect.getBoundingClientRect();
      const top = scroll + box.top;
      const last = rows.at(-1);
      if (kind === 'photo' && last?.kind === kind && Math.abs(last.top - top) <= 2) {
        last.items.push(effect);
        continue;
      }
      const minimum = kind === 'turntable' ? box.height * 0.55 : Math.min(52, box.height * 0.52);
      rows.push({ kind, items: [effect], top, bottom: scroll + box.bottom, minimum });
    }
    needsLayout = false;
  }

  function focusedRow() {
    const top = window.scrollY;
    const height = window.innerHeight;
    const bottom = top + height - (dock.classList.contains('is-visible') ? dock.offsetHeight : 0);
    const focus = top + (bottom - top) * 0.54;
    const atEnd = document.documentElement.scrollHeight - top - height < 24;
    let best;
    let distance = Infinity;
    for (const row of rows) {
      if (row.top >= bottom) break;
      if (row.bottom <= top) continue;
      const start = Math.max(top, row.top);
      const end = Math.min(bottom, row.bottom);
      if (end - start < row.minimum) continue;
      if (row.kind === 'turntable' || (row.kind === 'ending' && atEnd && row.bottom <= bottom)) return row;
      const offset = Math.abs((start + end) / 2 - focus);
      if (offset < distance) {
        best = row;
        distance = offset;
      }
    }
    return best;
  }

  function stop() {
    clearTimeout(replayTimer);
    cancelAnimationFrame(replayFrame);
    if (activeRow?.kind === 'turntable') video.pause();
    current?.classList.remove('patrol-playing');
    activeRow = undefined;
    current = undefined;
  }

  function play(index = 0) {
    current = activeRow.items[index];
    if (activeRow.kind === 'turntable') {
      video.play().catch(() => {}); // The poster remains available if autoplay is blocked.
      return;
    }
    current.classList.add('patrol-playing');
    const multiple = activeRow.items.length > 1;
    replayTimer = setTimeout(() => {
      current.classList.remove('patrol-playing');
      const items = activeRow.items;
      if (items.length > 1) play((items.indexOf(current) + 1) % items.length);
      else {
        // Separate the two style changes without forcing synchronous layout.
        replayFrame = requestAnimationFrame(() => {
          replayFrame = requestAnimationFrame(() => play());
        });
      }
    }, multiple ? replayDelay / 2 : replayDelay);
  }

  function refresh() {
    refreshFrame = undefined;
    if (reduced || document.hidden) return;
    if (needsLayout) measureRows();
    const row = focusedRow();
    if (row === activeRow) return;
    if (row?.items.includes(current)) {
      activeRow = row;
      return;
    }
    stop();
    activeRow = row;
    if (row) play();
  }

  function requestRefresh() {
    if (!reduced && !document.hidden && refreshFrame === undefined) {
      refreshFrame = requestAnimationFrame(refresh);
    }
  }

  function layoutChanged() {
    needsLayout = true;
    requestRefresh();
  }

  function syncPlayback() {
    syncPartners();
    if (reduced || document.hidden) stop();
    else layoutChanged();
  }

  if ('ResizeObserver' in window) {
    const layout = new ResizeObserver(layoutChanged);
    for (const element of document.querySelectorAll('.hero, main > *, .photo-grid, .photo-highlights, #countdown-dock')) {
      layout.observe(element);
    }
  }
  window.addEventListener('scroll', requestRefresh, { passive: true });
  window.addEventListener('resize', layoutChanged);
  window.addEventListener('load', layoutChanged, { once: true });
  document.addEventListener('visibilitychange', syncPlayback);
  preference.addEventListener('change', event => {
    reduced = event.matches;
    syncPlayback();
  });
  syncPlayback();
})();
