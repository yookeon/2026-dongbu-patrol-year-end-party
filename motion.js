(() => {
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const partners = document.querySelector('.partners');
  const partnersList = partners.querySelector('.partners-list');
  const partnersCopy = partnersList.cloneNode(true);
  const dock = document.querySelector('#countdown-dock');
  const ending = document.querySelector('.thanks-message');
  const turntable = document.querySelector('#staria');
  const turntableVideo = turntable.querySelector('video');
  const turntableToggle = turntable.querySelector('button');
  const effects = [...document.querySelectorAll('[data-patrol-effect]')];
  let activeEffect;
  let replayTimer;
  let updateFrame;
  let turntablePausedByUser = false;

  partnersCopy.setAttribute('aria-hidden', 'true');
  partnersCopy.inert = true;
  partnersList.after(partnersCopy);

  function syncMotionPreference() {
    partners.classList.toggle('partners-animated', !preference.matches);
    partnersCopy.hidden = preference.matches;
    turntableToggle.hidden = preference.matches;
  }

  function updateTurntableToggle() {
    const label = turntableVideo.paused ? '재생' : '일시 정지';
    turntableToggle.textContent = label;
    turntableToggle.setAttribute('aria-label', `순찰차 영상 ${label}`);
  }

  function stop() {
    window.clearTimeout(replayTimer);
    if (!activeEffect) return;
    if (activeEffect === turntable) turntableVideo.pause();
    activeEffect.classList.remove('patrol-playing');
    activeEffect = undefined;
  }

  function play(effect) {
    if (effect === turntable) {
      if (!turntablePausedByUser) turntableVideo.play().catch(updateTurntableToggle);
      return;
    }
    effect.classList.remove('patrol-playing');
    // Flush the previous animation so the same CSS sequence can replay.
    void effect.offsetWidth;
    effect.classList.add('patrol-playing');
    const hasOtherPhoto = Boolean(nextPhotoInRow(effect));
    const interval = hasOtherPhoto ? 2650 : 5300;
    replayTimer = window.setTimeout(() => {
      const next = nextPhotoInRow(effect);
      if (next) selectEffect(next);
      else play(effect);
    }, interval);
  }

  function onSamePhotoRow(first, second) {
    if (first?.dataset.patrolEffect !== 'photo' || second?.dataset.patrolEffect !== 'photo') return false;
    return Math.abs(first.getBoundingClientRect().top - second.getBoundingClientRect().top) <= 2;
  }

  function nextPhotoInRow(effect) {
    if (effect.dataset.patrolEffect !== 'photo') return undefined;
    const row = effects.filter((other) => onSamePhotoRow(effect, other));
    return row.length > 1 ? row[(row.indexOf(effect) + 1) % row.length] : undefined;
  }

  function selectEffect(effect) {
    stop();
    activeEffect = effect;
    if (effect) play(effect);
  }

  function mostVisibleEffect() {
    const bottom = window.innerHeight - (dock.classList.contains('is-visible') ? dock.offsetHeight : 0);
    const focus = bottom * 0.54;
    const atEnd = document.documentElement.scrollHeight - window.scrollY - window.innerHeight < 24;
    let best;
    let bestDistance = Infinity;

    for (const effect of effects) {
      const box = effect.getBoundingClientRect();
      const start = Math.max(0, box.top);
      const end = Math.min(bottom, box.bottom);
      const minimumVisible = effect === turntable ? box.height * 0.55 : Math.min(52, box.height * 0.52);
      if (end - start < minimumVisible) continue;
      if (effect === turntable) return effect;
      if (effect === ending && atEnd && box.bottom <= bottom) return effect;
      const distance = Math.abs((start + end) / 2 - focus);
      if (distance >= bestDistance) continue;
      best = effect;
      bestDistance = distance;
    }
    return best;
  }

  function refresh() {
    updateFrame = undefined;
    const next = preference.matches || document.hidden ? undefined : mostVisibleEffect();
    if (next === activeEffect || onSamePhotoRow(next, activeEffect)) return;
    selectEffect(next);
  }

  function requestRefresh() {
    if (updateFrame === undefined) updateFrame = window.requestAnimationFrame(refresh);
  }

  turntableToggle.addEventListener('click', () => {
    turntablePausedByUser = !turntableVideo.paused;
    if (turntablePausedByUser) turntableVideo.pause();
    else selectEffect(turntable);
  });
  turntableVideo.addEventListener('play', updateTurntableToggle);
  turntableVideo.addEventListener('pause', updateTurntableToggle);
  preference.addEventListener('change', () => {
    syncMotionPreference();
    if (preference.matches) stop();
    requestRefresh();
  });
  window.addEventListener('scroll', requestRefresh, { passive: true });
  window.addEventListener('resize', requestRefresh);
  window.addEventListener('load', requestRefresh, { once: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else requestRefresh();
  });

  syncMotionPreference();
  requestRefresh();
})();
