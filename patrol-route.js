(() => {
  const scene = document.querySelector('.patrol-scene');
  const program = scene.querySelector('.patrol-program');
  const stations = [...program.querySelectorAll('.patrol-station')];
  const year = program.querySelector('.patrol-year');
  const map = scene.querySelector('.patrol-map');
  const track = scene.querySelector('.patrol-track');
  const road = scene.querySelector('.patrol-road');
  const car = scene.querySelector('.patrol-car');
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');

  const stationPause = 760;
  const mapDriveTime = 2450;
  const arrivalPause = 2200;
  const fadeTime = 180;
  const millisecondsPerPixel = 9;
  let startedAt = performance.now();
  let inView = !('IntersectionObserver' in window);
  let frameRequest;
  let route;

  function measureRoute() {
    const origin = scene.getBoundingClientRect();
    const scheduleBox = program.getBoundingClientRect();
    const stationBoxes = stations.map((station) => station.getBoundingClientRect());
    const yearBox = year.getBoundingClientRect();
    const mapBox = map.getBoundingClientRect();
    if (!mapBox.width || !mapBox.height) return;

    const axis = stationBoxes[0].left + stationBoxes[0].width / 2 - origin.left;
    const startY = scheduleBox.top - origin.top + 12;
    const middle = yearBox.top + yearBox.height / 2 - origin.top;
    const belowYear = yearBox.bottom - origin.top + car.clientHeight / 2;
    const beforeYear = yearBox.left - origin.left - 10;
    const afterYear = yearBox.right - origin.left + 10;

    // Match the road on the map artwork from its upper edge to the venue pin.
    const scaleX = mapBox.width / 1080;
    const scaleY = mapBox.height / 690;
    const point = (x, y) => `${mapBox.left - origin.left + x * scaleX} ${mapBox.top - origin.top + y * scaleY}`;
    const entryX = mapBox.left - origin.left + 1024 * scaleX;
    const entryY = mapBox.top - origin.top;
    const turn = Math.min(18, (beforeYear - axis) / 3, (entryX - afterYear) / 3);
    const mapCurves = [
      `C ${point(995, 17)} ${point(937, 21)} ${point(886, 91)}`,
      `C ${point(832, 165)} ${point(749, 282)} ${point(699, 355)}`,
      `C ${point(656, 423)} ${point(585, 317)} ${point(532, 332)}`,
      `C ${point(509, 338)} ${point(502, 350)} ${point(493, 361)}`,
    ].join(' ');

    track.setAttribute('d', [
      `M ${axis} ${startY} V ${middle - turn}`,
      `Q ${axis} ${middle} ${axis + turn} ${middle} H ${beforeYear - 10}`,
      `C ${beforeYear} ${middle} ${beforeYear} ${belowYear} ${beforeYear + 12} ${belowYear}`,
      `H ${afterYear - 12}`,
      `C ${afterYear} ${belowYear} ${afterYear} ${middle} ${afterYear + 10} ${middle}`,
      `H ${entryX - turn} Q ${entryX} ${middle} ${entryX} ${middle + turn}`,
      `V ${entryY} ${mapCurves}`,
    ].join(' '));
    road.setAttribute('d', `M ${entryX} ${entryY} ${mapCurves}`);

    const length = track.getTotalLength();
    const mapEntry = length - road.getTotalLength();
    // Park with the front beside the pin so the venue marker remains legible.
    const parking = Math.max(mapEntry, length - Math.max(21, car.clientWidth * 0.75));
    const legs = [];
    let time = fadeTime;
    let position = 0;

    function addLeg(to, driveTime, pause) {
      const end = time + driveTime;
      legs.push({ from: position, to, start: time, end, resume: end + pause });
      position = to;
      time = end + pause;
    }

    for (const box of stationBoxes) {
      const stop = box.top + box.height / 2 - origin.top - startY;
      addLeg(stop, (stop - position) * millisecondsPerPixel, stationPause);
    }
    addLeg(mapEntry, (mapEntry - position) * millisecondsPerPixel, 0);
    const mapStarts = time;
    addLeg(parking, mapDriveTime, arrivalPause);
    route = { legs, parking, mapStarts, arrival: mapStarts + mapDriveTime, duration: time + fadeTime };
  }

  function draw(at, opacity, state) {
    const point = track.getPointAtLength(at);
    const ahead = track.getPointAtLength(at + 3);
    const behind = track.getPointAtLength(Math.max(0, at - 3));
    const angle = Math.atan2(ahead.y - behind.y, ahead.x - behind.x);
    car.style.transform = `translate3d(${point.x}px, ${point.y}px, 0) translate(-50%, -50%) rotate(${angle}rad)`;
    car.style.opacity = opacity;
    if (state !== map.dataset.patrolState) {
      map.dataset.patrolState = state;
      map.classList.toggle('patrol-map-played', state === 'arrived' && !preference.matches);
    }
  }

  function render(now) {
    if (preference.matches) {
      draw(route.parking, 1, 'arrived');
      map.classList.remove('patrol-map-played');
      return;
    }

    const elapsed = Math.max(0, now - startedAt) % route.duration;
    const leg = route.legs.find((item) => elapsed <= item.resume) ?? route.legs.at(-1);
    const progress = Math.min(1, Math.max(0, (elapsed - leg.start) / (leg.end - leg.start)));
    const at = leg.from + (leg.to - leg.from) * progress;
    const opacity = Math.min(1, elapsed / fadeTime, (route.duration - elapsed) / fadeTime);
    const state = elapsed >= route.arrival ? 'arrived' : elapsed >= route.mapStarts ? 'driving' : 'waiting';
    draw(at, opacity, state);
  }

  function frame(now) {
    frameRequest = undefined;
    render(now);
    requestFrame();
  }

  function requestFrame() {
    if (route && inView && !document.hidden && !preference.matches && frameRequest === undefined) {
      frameRequest = window.requestAnimationFrame(frame);
    }
  }

  function layout() {
    measureRoute();
    if (!route) return;
    render(performance.now());
    requestFrame();
  }

  preference.addEventListener('change', () => {
    if (!preference.matches) startedAt = performance.now();
    if (route) render(performance.now());
    requestFrame();
  });
  document.addEventListener('visibilitychange', requestFrame);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      requestFrame();
    }).observe(scene);
  }
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(layout);
    for (const element of [scene, program, year, map]) observer.observe(element);
  } else {
    window.addEventListener('resize', layout);
    window.addEventListener('load', layout, { once: true });
  }
  car.removeAttribute('hidden');
  layout();
})();
