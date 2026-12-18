# Seasonal celebration overlay (core build)

Open `demo/index.html`. To use on a site:

    <script src="overlay.js"></script>
    <script>createCelebrationOverlay({ timezone: 'Asia/Colombo' }).start();</script>

API: start, set(name), off, pause, resume, stats, destroy.
Effects: snow, rain, confetti, balloons, fireworks, leaves, fireflies, embers, bubbles, meteors. `optOut()` / `optIn()` save the visitor's choice. URL override: `?fx=snow` or `?fx=off`.
Tests: `node --test tests/unit.test.js` and `python tests/browser_test.py` (needs Playwright).

Options: `duration` (ms, 0 = unlimited), `showToggle` (built-in off button). Particle count adapts to frame time, and reduced-motion changes apply immediately.

## Not included from the full specification
Other effects and festival/composite presets, WebGL2, workers, framework wrappers, click/cursor effects,
blend, midnight finale, lightning, wet sheen, battery/colour-scheme tuning,
offscreen detection, size-limit, Lighthouse CI.
Not verified: frame rate, mobile devices, 10-minute heap growth.
