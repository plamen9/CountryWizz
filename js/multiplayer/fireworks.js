// js/multiplayer/fireworks.js — Canvas confetti burst + trophy winner popup

/**
 * Show the winner popup with confetti animation.
 * @param {object} opts
 * @param {string|null} opts.winnerName — null means tie
 * @param {boolean} opts.isTie
 * @param {Array} opts.players — [{name, score}]
 * @param {number} opts.finalBonus
 * @param {string|null} opts.leaderName
 * @param {Function} opts.onClose
 */
export function showWinnerPopup({ winnerName, isTie, players, finalBonus, leaderName, onClose }) {
    // Remove any existing overlay
    const existing = document.getElementById('winner-modal');
    if (existing) existing.remove();

    // Create overlay
    const overlay = document.createElement('div');
    overlay.id = 'winner-modal';
    overlay.className = 'winner-overlay';

    // Card
    const card = document.createElement('div');
    card.className = 'winner-card';

    // Trophy
    const trophy = document.createElement('img');
    trophy.src = 'assets/images/trophy.svg';
    trophy.alt = 'Trophy';
    trophy.className = 'winner-trophy';
    card.appendChild(trophy);

    // Title
    const title = document.createElement('h2');
    title.className = 'winner-title';
    title.textContent = isTie ? "It's a Tie!" : `${winnerName} Wins!`;
    card.appendChild(title);

    // Scores
    const scoresDiv = document.createElement('div');
    scoresDiv.className = 'winner-scores';

    players.forEach((p) => {
        const row = document.createElement('div');
        row.className = 'winner-score-row';
        const nameEl = document.createElement('span');
        nameEl.className = 'winner-player-name';
        nameEl.textContent = p.name;
        const scoreEl = document.createElement('span');
        scoreEl.className = 'winner-player-score';
        scoreEl.textContent = p.score;
        row.appendChild(nameEl);
        row.appendChild(scoreEl);
        scoresDiv.appendChild(row);
    });
    card.appendChild(scoresDiv);

    // Bonus line
    if (finalBonus > 0 && leaderName) {
        const bonusLine = document.createElement('div');
        bonusLine.className = 'winner-bonus-line';
        bonusLine.textContent = `⚡ Speed bonus: +${finalBonus} to ${leaderName}`;
        card.appendChild(bonusLine);
    }

    // Close button
    const closeBtn = document.createElement('button');
    closeBtn.className = 'winner-close-btn';
    closeBtn.textContent = 'Play Again';
    closeBtn.addEventListener('click', close);
    card.appendChild(closeBtn);

    // Canvas for confetti
    const canvas = document.createElement('canvas');
    canvas.id = 'fireworks-canvas';
    canvas.className = 'fireworks-canvas';

    overlay.appendChild(canvas);
    overlay.appendChild(card);
    document.body.appendChild(overlay);

    // Trigger entry animation
    requestAnimationFrame(() => overlay.classList.add('winner-overlay--visible'));

    // Run confetti
    const stopConfetti = runConfetti(canvas);

    // Auto-close after 8s
    const autoCloseTimer = setTimeout(close, 8000);

    function close() {
        clearTimeout(autoCloseTimer);
        stopConfetti();
        overlay.classList.remove('winner-overlay--visible');
        setTimeout(() => {
            overlay.remove();
            if (onClose) onClose();
        }, 300);
    }

    // Click backdrop to close
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) close();
    });
}

/* ------------------------------------------------------------------ */
/*  Confetti engine                                                    */
/* ------------------------------------------------------------------ */

function runConfetti(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => {};

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#f44336', '#e91e63', '#9c27b0', '#673ab7', '#3f51b5',
        '#2196f3', '#03a9f4', '#00bcd4', '#4caf50', '#8bc34a',
        '#ffeb3b', '#ffc107', '#ff9800', '#ff5722'];

    const particles = [];
    const PARTICLE_COUNT = 120;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
        particles.push({
            x: canvas.width / 2 + (Math.random() - 0.5) * 200,
            y: canvas.height + 10,
            vx: (Math.random() - 0.5) * 12,
            vy: -(Math.random() * 18 + 8),
            w: Math.random() * 10 + 4,
            h: Math.random() * 6 + 3,
            color: colors[Math.floor(Math.random() * colors.length)],
            rotation: Math.random() * 360,
            rotationSpeed: (Math.random() - 0.5) * 10,
            gravity: 0.25 + Math.random() * 0.15,
            opacity: 1,
            decay: 0.003 + Math.random() * 0.003,
        });
    }

    let running = true;
    let raf;

    function frame() {
        if (!running) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        let alive = false;
        for (const p of particles) {
            p.x += p.vx;
            p.vy += p.gravity;
            p.y += p.vy;
            p.rotation += p.rotationSpeed;
            p.opacity -= p.decay;
            if (p.opacity <= 0) continue;
            alive = true;

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate((p.rotation * Math.PI) / 180);
            ctx.globalAlpha = Math.max(0, p.opacity);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
            ctx.restore();
        }

        if (alive) {
            raf = requestAnimationFrame(frame);
        }
    }

    raf = requestAnimationFrame(frame);

    return () => {
        running = false;
        if (raf) cancelAnimationFrame(raf);
    };
}

/* ------------------------------------------------------------------ */
/*  Bonus +1 float animation                                           */
/* ------------------------------------------------------------------ */

/**
 * Trigger a floating "+1" animation near a target element.
 */
export function animateBonusFloat(targetEl) {
    const rect = targetEl.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = 'mp-bonus-animation';
    el.textContent = '+1 ⚡';
    el.style.left = `${rect.left + rect.width / 2}px`;
    el.style.top = `${rect.top}px`;
    document.body.appendChild(el);

    el.addEventListener('animationend', () => el.remove());
}
