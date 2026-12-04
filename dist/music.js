const tracks = [
  ['潮汐航线', 'tidebound.mp3'],
  ['潮汐慢航', 'tide-sailing.mp3'],
  ['灯塔守夜', 'lantern-waltz.mp3'],
  ['东风起帆', 'east-wind.mp3']
];

export function setupMusic(audio) {
  const key = 'tidebound-music';
  const notice = document.querySelector('#music-notice');
  const sheet = document.querySelector('#sheet');
  let enabled = true;
  let interacted = false;
  let index = 0;
  let announce = true;
  let timer;

  try {
    enabled = localStorage.getItem(key) !== 'off';
  } catch {}

  let errorMessage = '';
  let request = 0;
  const dock = document.querySelector('#deck-music');
  const note = dock.querySelector('#deck-note');

  audio.volume = 0.26;
  try {
    const stored = localStorage.getItem(key + '-volume');
    if (stored !== null && Number.isFinite(Number(stored))) {
      audio.volume = Math.max(0, Math.min(1, Number(stored)));
    }
    audio.muted = localStorage.getItem(key + '-muted') === 'true';
  } catch {}

  function remember(suffix, value) {
    try {
      localStorage.setItem(key + suffix, String(value));
    } catch {}
  }

  function placeNotice() {
    (sheet.open ? sheet : document.body).append(notice);
  }
  sheet.addEventListener('close', placeNotice);

  function showTitle() {
    placeNotice();
    notice.querySelector('strong').textContent = tracks[index][0];
    notice.hidden = false;
    notice.classList.remove('counting');
    void notice.offsetWidth;
    notice.classList.add('counting');
    clearTimeout(timer);
    timer = setTimeout(() => {
      notice.hidden = true;
    }, 4000);
  }

  function display() {
    const silent = audio.muted || audio.volume === 0;
    note.dataset.playing = String(!audio.paused && !silent);
    note.dataset.silent = String(silent || audio.paused);
    note.setAttribute('aria-label', audio.paused ? '播放背景音乐' : silent ? '取消静音' : '静音背景音乐');
    note.title = note.getAttribute('aria-label');

    for (const slider of document.querySelectorAll('[data-volume]')) {
      slider.value = Math.round(audio.volume * 100);
    }

    const mute = document.querySelector('#music-player [data-mute]');
    if (mute) {
      mute.textContent = silent ? '取消静音' : '静音';
      mute.setAttribute('aria-pressed', String(silent));
    }

    const toggle = document.querySelector('#tidebound-toggle');
    if (!toggle) return;
    toggle.textContent = audio.paused ? '播放小调' : '暂停';
    document.querySelector('#tidebound-status').textContent = errorMessage;
    document.querySelector('#music-track').textContent = tracks[index][0];
  }

  function sync() {
    const current = ++request;
    if (enabled && interacted && !document.hidden) {
      audio.play().catch(error => {
        if (current !== request || error.name === 'AbortError') return;
        errorMessage = '《' + tracks[index][0] + '》暂时无法播放，请稍后重试。';
        display();
      });
    } else {
      audio.pause();
    }
    display();
  }

  function switchTrack(step) {
    interacted = true;
    index = (index + step + tracks.length) % tracks.length;
    audio.src = './sounds/' + tracks[index][1];
    errorMessage = '';
    announce = true;
    sync();
  }

  audio.addEventListener('play', display);
  audio.addEventListener('pause', display);
  audio.addEventListener('playing', () => {
    errorMessage = '';
    display();
    if (announce) {
      announce = false;
      showTitle();
    }
  });
  audio.addEventListener('ended', () => switchTrack(1));
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => audio.pause());
  window.addEventListener('pageshow', sync);

  function muteToggle() {
    if (audio.volume === 0) audio.volume = 0.26;
    else if (!audio.muted) {
      audio.muted = true;
      remember('-muted', true);
      display();
      return;
    }
    audio.muted = false;
    remember('-muted', false);
    remember('-volume', audio.volume);
    display();
  }

  function bindShared(group) {
    group.querySelector('[data-prev]').onclick = () => switchTrack(-1);
    group.querySelector('[data-next]').onclick = () => switchTrack(1);
    group.querySelector('[data-volume]').oninput = e => {
      audio.volume = Number(e.target.value) / 100;
      audio.muted = false;
      remember('-volume', audio.volume);
      remember('-muted', false);
      display();
    };
  }

  bindShared(dock);
  note.onclick = () => {
    if (audio.paused) {
      interacted = true;
      enabled = true;
      audio.muted = false;
      if (audio.volume === 0) audio.volume = 0.26;
      remember('', 'on');
      remember('-muted', false);
      remember('-volume', audio.volume);
      sync();
    } else {
      muteToggle();
    }
  };

  dock.addEventListener('keydown', e => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter'].includes(e.code)) {
      e.stopPropagation();
    }
  });
  dock.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') dock.dataset.open = 'true';
  });
  document.addEventListener(
    'pointerdown',
    e => {
      if (!dock.contains(e.target)) {
        delete dock.dataset.open;
        if (dock.contains(document.activeElement)) document.activeElement.blur();
      }
    },
    true
  );

  display();

  return function bindPlayer(player) {
    bindShared(player);
    player.querySelector('[data-mute]').onclick = muteToggle;
    player.querySelector('#tidebound-toggle').onclick = () => {
      interacted = true;
      enabled = audio.paused;
      errorMessage = '';
      if (!enabled) notice.hidden = true;
      try {
        localStorage.setItem(key, enabled ? 'on' : 'off');
      } catch {}
      sync();
    };
    display();
  };
}
