/**
 * VR session helpers: fullscreen, landscape lock, portrait blocker.
 */
const VRSession = (function () {
  let portraitBlocker = null;
  let orientationLocked = false;
  let resizeListener = null;

  function getFullscreenElement() {
    return document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement ||
      null;
  }

  async function enterFullscreen() {
    const el = document.documentElement;
    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      } else if (el.mozRequestFullScreen) {
        await el.mozRequestFullScreen();
      } else if (el.msRequestFullscreen) {
        await el.msRequestFullscreen();
      }
      return !!getFullscreenElement();
    } catch {
      return false;
    }
  }

  async function exitFullscreen() {
    try {
      if (getFullscreenElement()) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          await document.webkitExitFullscreen();
        } else if (document.mozCancelFullScreen) {
          await document.mozCancelFullScreen();
        } else if (document.msExitFullscreen) {
          await document.msExitFullscreen();
        }
      }
    } catch {
      /* ignore */
    }
  }

  function isPortrait() {
    return window.innerHeight > window.innerWidth;
  }

  function updatePortraitBlocker() {
    if (!portraitBlocker) return;
    portraitBlocker.classList.toggle('visible', isPortrait());
  }

  function showPortraitBlocker() {
    portraitBlocker = document.getElementById('vrPortraitBlocker');
    if (!portraitBlocker) return;

    updatePortraitBlocker();
    resizeListener = () => updatePortraitBlocker();
    window.addEventListener('resize', resizeListener);
    window.addEventListener('orientationchange', resizeListener);
  }

  function hidePortraitBlocker() {
    if (portraitBlocker) {
      portraitBlocker.classList.remove('visible');
    }
    if (resizeListener) {
      window.removeEventListener('resize', resizeListener);
      window.removeEventListener('orientationchange', resizeListener);
      resizeListener = null;
    }
  }

  async function lockLandscape() {
    try {
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock('landscape');
        orientationLocked = true;
        return true;
      }
    } catch {
      /* Fullscreen may be required first; portrait blocker is the fallback */
    }
    return false;
  }

  function unlockOrientation() {
    try {
      if (screen.orientation && screen.orientation.unlock && orientationLocked) {
        screen.orientation.unlock();
      }
    } catch {
      /* ignore */
    }
    orientationLocked = false;
  }

  async function begin() {
    showPortraitBlocker();

    const fsOk = await enterFullscreen();
    if (fsOk) {
      await lockLandscape();
    } else {
      await lockLandscape();
    }

    updatePortraitBlocker();
    return { fullscreen: !!getFullscreenElement(), landscape: !isPortrait() };
  }

  async function end() {
    hidePortraitBlocker();
    unlockOrientation();
    await exitFullscreen();
  }

  function isFullscreen() {
    return !!getFullscreenElement();
  }

  return {
    begin,
    end,
    isPortrait,
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    lockLandscape,
    unlockOrientation,
    updatePortraitBlocker,
  };
})();
