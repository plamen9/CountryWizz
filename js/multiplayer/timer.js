// js/multiplayer/timer.js — Match stopwatch & gap timer

let stopwatchRAF = null;
let gapRAF = null;

/**
 * Format milliseconds as MM:SS.
 */
function formatTime(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Start the match stopwatch. Renders into `el`.
 * `startTime` is the server epoch ms when game started.
 * `serverNow` is the server's current time (for drift compensation).
 */
export function startStopwatch(el, startTime, serverNow) {
    const drift = Date.now() - serverNow; // positive if client is ahead
    stopRAF();

    function tick() {
        const elapsed = Date.now() - drift - startTime;
        el.textContent = formatTime(elapsed);
        stopwatchRAF = requestAnimationFrame(tick);
    }
    tick();
}

/**
 * Stop the match stopwatch.
 */
export function stopStopwatch() {
    stopRAF();
}

function stopRAF() {
    if (stopwatchRAF !== null) {
        cancelAnimationFrame(stopwatchRAF);
        stopwatchRAF = null;
    }
}

/* ------------------------------------------------------------------ */
/*  Gap Timer — runs after leader finishes                             */
/* ------------------------------------------------------------------ */

let lastShownBonusCount = 0;

/**
 * Start the gap timer that counts how long the leader has been waiting.
 * Returns a cleanup function.
 * `onBonusTick(bonusCount)` is called each time a new +1 bonus is earned.
 */
export function startGapTimer(gapEl, leaderFinishAt, serverNow, onBonusTick) {
    const drift = Date.now() - serverNow;
    lastShownBonusCount = 0;
    stopGapTimer();

    function tick() {
        const elapsed = Date.now() - drift - leaderFinishAt;
        const seconds = Math.max(0, Math.floor(elapsed / 1000));
        gapEl.textContent = `+${seconds}s lead`;

        const bonus = Math.floor(elapsed / 10000);
        if (bonus > lastShownBonusCount) {
            lastShownBonusCount = bonus;
            if (onBonusTick) onBonusTick(bonus);
        }

        gapRAF = requestAnimationFrame(tick);
    }
    tick();
}

/**
 * Stop the gap timer.
 */
export function stopGapTimer() {
    if (gapRAF !== null) {
        cancelAnimationFrame(gapRAF);
        gapRAF = null;
    }
    lastShownBonusCount = 0;
}

/**
 * Reset the last shown bonus count (e.g., when starting a new game).
 */
export function resetBonusCount() {
    lastShownBonusCount = 0;
}

export function getLastShownBonusCount() {
    return lastShownBonusCount;
}
