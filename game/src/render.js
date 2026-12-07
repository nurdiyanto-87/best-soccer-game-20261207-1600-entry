// Everything on screen: the pitch, the crowd, the players, the ball, the scoreboard
// and the title / pause / full-time screens. It only reads the world, never changes it.
import { GOAL_DEPTH, GOAL_MOUTH, PITCH, PLAYER_R, TEAMS, VIEW_H, VIEW_W } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function fmtClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const crowd = [];
  // A ring of crowd dots around the pitch, each with its own seat and bounce phase.
  for (let i = 0; i < 520; i++) {
    const side = i % 4;
    let x;
    let y;
    if (side === 0) {
      x = 8 + Math.random() * (VIEW_W - 16);
      y = 66 + Math.random() * 16;
    } else if (side === 1) {
      x = 8 + Math.random() * (VIEW_W - 16);
      y = VIEW_H - 26 + Math.random() * 16;
    } else if (side === 2) {
      x = 8 + Math.random() * 14;
      y = 96 + Math.random() * (PITCH.h - 20);
    } else {
      x = VIEW_W - 22 + Math.random() * 14;
      y = 96 + Math.random() * (PITCH.h - 20);
    }
    crowd.push({ x, y, phase: Math.random() * Math.PI * 2, hue: Math.random() });
  }

  function drawCrowd(excitement, time) {
    for (const fan of crowd) {
      const jump = excitement > 0.25 ? Math.abs(Math.sin(time * 9 + fan.phase)) * excitement * 7 : 0;
      ctx.fillStyle = fan.hue < 0.33 ? '#f4a261' : fan.hue < 0.66 ? '#e9c46a' : '#90be6d';
      ctx.beginPath();
      ctx.arc(fan.x, fan.y - jump, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    // Mown stripes.
    const stripes = 8;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
      ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes, PITCH.h);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line and centre circle + spot.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const dir of [1, -1]) {
      const boxX = dir === 1 ? PITCH.x : PITCH.x + PITCH.w - 150;
      ctx.strokeRect(boxX, PITCH.y + PITCH.h / 2 - 130, 150, 260);
      const smallX = dir === 1 ? PITCH.x : PITCH.x + PITCH.w - 62;
      ctx.strokeRect(smallX, PITCH.y + PITCH.h / 2 - 74, 62, 148);
      // Penalty spot and arc.
      const spotX = dir === 1 ? PITCH.x + 104 : PITCH.x + PITCH.w - 104;
      ctx.beginPath();
      ctx.arc(spotX, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      const arcX = dir === 1 ? PITCH.x + 104 : PITCH.x + PITCH.w - 104;
      ctx.arc(arcX, PITCH.y + PITCH.h / 2, 62, dir === 1 ? -0.9 : Math.PI - 0.9, dir === 1 ? 0.9 : Math.PI + 0.9);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0, a1] of [
      [PITCH.x, PITCH.y, 0, Math.PI / 2],
      [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2, Math.PI],
      [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI, (3 * Math.PI) / 2],
      [PITCH.x, PITCH.y + PITCH.h, (3 * Math.PI) / 2, Math.PI * 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, a0, a1);
      ctx.stroke();
    }
  }

  function drawGoals() {
    const midY = PITCH.y + PITCH.h / 2;
    for (const side of ['left', 'right']) {
      const x = side === 'left' ? PITCH.x : PITCH.x + PITCH.w;
      const out = side === 'left' ? -GOAL_DEPTH : 0;
      // Net.
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(x + out, midY - GOAL_MOUTH / 2, GOAL_DEPTH, GOAL_MOUTH);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(x + out + (i * GOAL_DEPTH) / 4, midY - GOAL_MOUTH / 2);
        ctx.lineTo(x + out + (i * GOAL_DEPTH) / 4, midY + GOAL_MOUTH / 2);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 3, midY - GOAL_MOUTH / 2 - 3, 6, GOAL_MOUTH + 6);
    }
  }

  function drawPlayer(p, isControlled, time) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER_R - 3, PLAYER_R * 0.9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Control ring under the human's player.
    if (isControlled) {
      ctx.strokeStyle = '#ffd60a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 7 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Body: shirt circle, shorts arc, head.
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.arc(p.x, p.y + 5, PLAYER_R * 0.62, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 3, 6.5, 0, Math.PI * 2);
    ctx.fill();
    // Direction tick so the facing is readable.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(p.facing) * (PLAYER_R + 4), p.y + Math.sin(p.facing) * (PLAYER_R + 4));
    ctx.stroke();
    // Shirt number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 1);
    // Goalkeeper gloves.
    if (p.role === 'gk') {
      ctx.fillStyle = '#ffd60a';
      ctx.beginPath();
      ctx.arc(p.x - 10, p.y - 8, 3.5, 0, Math.PI * 2);
      ctx.arc(p.x + 10, p.y - 8, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBall(ball, time) {
    // Shadow, then a classic black-and-white ball with a spin marker.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 7, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
    const spin = time * 6 + ball.x * 0.02;
    ctx.fillStyle = '#222';
    for (let i = 0; i < 3; i++) {
      const a = spin + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * 6.5, ball.y + Math.sin(a) * 6.5, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawScoreboard(state) {
    const cx = VIEW_W / 2;
    ctx.fillStyle = 'rgba(10,20,16,0.88)';
    roundRect(cx - 250, 12, 500, 56, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    roundRect(cx - 250, 12, 500, 56, 10);
    ctx.stroke();
    // Team chips.
    ctx.fillStyle = TEAMS.home.shirt;
    roundRect(cx - 238, 22, 84, 36, 6);
    ctx.fill();
    ctx.fillStyle = TEAMS.away.shirt;
    roundRect(cx + 154, 22, 84, 36, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(TEAMS.home.short, cx - 196, 41);
    ctx.fillText(TEAMS.away.short, cx + 196, 41);
    // Score and clock.
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`${state.score.home}  -  ${state.score.away}`, cx, 40);
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = state.timeLeft <= 15 && state.phase === 'play' ? '#ff5d5d' : '#cfe8d8';
    ctx.fillText(fmtClock(state.timeLeft), cx, 62 - 2);
    // Stamina bar for the controlled player.
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(24, 24, 150, 10);
    ctx.fillStyle = '#ffd60a';
    ctx.fillRect(24, 24, 150 * (state.controlledStamina ?? 1), 10);
    ctx.fillStyle = '#e8f5ee';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('STAMINA  (Shift = sprint)', 24, 48);
    // Shots tally, bottom right.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cfe8d8';
    ctx.font = '13px sans-serif';
    ctx.fillText(`Shots  TAN ${state.shots.home}  -  ${state.shots.away} KOM`, VIEW_W - 24, 40);
    ctx.textAlign = 'center';
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function banner(text, sub, color) {
    ctx.fillStyle = 'rgba(8,18,12,0.72)';
    ctx.fillRect(0, VIEW_H / 2 - 92, VIEW_W, 184);
    ctx.fillStyle = color;
    ctx.font = 'bold 84px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, VIEW_W / 2, VIEW_H / 2 - 18);
    if (sub) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(sub, VIEW_W / 2, VIEW_H / 2 + 52);
    }
  }

  function drawTitle(state, best) {
    ctx.fillStyle = '#0d2818';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawCrowd(0.15, 0);
    drawPitch();
    drawGoals();
    ctx.fillStyle = 'rgba(6,16,10,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffd60a';
    ctx.font = 'bold 92px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TANDURAN CUP', VIEW_W / 2, 168);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('Tanduran FC  vs  Komodo United  —  5 lawan 5, 2 menit', VIEW_W / 2, 240);
    ctx.font = '22px sans-serif';
    ctx.fillStyle = '#d7f5e3';
    ctx.fillText('WASD / panah — bergerak      Spasi — tembak / umpan ke arah mouse', VIEW_W / 2, 316);
    ctx.fillText('Klik — umpan ke arah klik      Shift — sprint (pakai stamina)', VIEW_W / 2, 350);
    ctx.fillText('Kamu mengontrol pemain TAN dengan cincin kuning. Cetak gol lebih banyak!', VIEW_W / 2, 384);
    ctx.fillStyle = '#ffd60a';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('Tekan SPASI atau KLIK untuk kick-off', VIEW_W / 2, 452);
    if (best > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '20px sans-serif';
      ctx.fillText(`Gol terbanyakmu dalam satu laga: ${best}`, VIEW_W / 2, 500);
    }
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#9db8a6';
    ctx.fillText('Sepak bola sawah buatan sendiri — tanpa klub atau pemain sungguhan.', VIEW_W / 2, 668);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6,16,10,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    banner('JEDA', 'Tekan P atau Spasi untuk lanjut', '#ffffff');
  }

  function drawOver(state) {
    ctx.fillStyle = 'rgba(6,16,10,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const { home, away } = state.score;
    const result = home > away ? 'MENANG!' : home < away ? 'KALAH' : 'SERI';
    const color = home > away ? '#ffd60a' : home < away ? '#ff5d5d' : '#ffffff';
    ctx.fillStyle = color;
    ctx.font = 'bold 84px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`FULL TIME — ${result}`, VIEW_W / 2, 200);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText(`Tanduran FC  ${home}  -  ${away}  Komodo United`, VIEW_W / 2, 300);
    ctx.font = '24px sans-serif';
    ctx.fillStyle = '#d7f5e3';
    ctx.fillText(`Tembakan: TAN ${state.shots.home}  •  KOM ${state.shots.away}`, VIEW_W / 2, 366);
    ctx.fillText(home > away ? 'Tanduran juara sawah hari ini!' : home < away ? 'Komodo menang kali ini — balas dendam?' : 'Imbang! Laga ulangan menanti.', VIEW_W / 2, 404);
    ctx.fillStyle = '#ffd60a';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('Tekan SPASI atau KLIK untuk main lagi', VIEW_W / 2, 486);
  }

  function draw(state, screen, best, time) {
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    // Dark green surround for the stands.
    ctx.fillStyle = '#123524';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawCrowd(state.crowdExcitement, time);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawPitch();
    drawGoals();
    const controlled = state.controlled;
    // Draw players furthest from the ball first so the ball carrier reads on top.
    const ordered = [...state.players].sort((a, b) => {
      const da = Math.hypot(a.x - state.ball.x, a.y - state.ball.y);
      const db = Math.hypot(b.x - state.ball.x, b.y - state.ball.y);
      return db - da;
    });
    for (const p of ordered) drawPlayer(p, p === controlled, time);
    drawBall(state.ball, time);
    drawScoreboard(state);
    // Hint line at the bottom during play.
    if (screen === SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WASD bergerak  •  Spasi tembak  •  Klik umpan  •  Shift sprint  •  P jeda', VIEW_W / 2, VIEW_H - 8);
    }
    if (state.phase === 'kickoff') {
      ctx.fillStyle = 'rgba(6,16,10,0.45)';
      ctx.fillRect(0, VIEW_H / 2 - 44, VIEW_W, 88);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 40px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.timeLeft >= 119.9 ? 'KICK-OFF!' : 'KICK-OFF', VIEW_W / 2, VIEW_H / 2);
    }
    if (state.goalFlash > 0 && state.lastScorer) {
      const scorer = TEAMS[state.lastScorer];
      banner('GOOOL!', `${scorer.name} mencetak gol!  ${state.score.home} - ${state.score.away}`, scorer.shirt);
    }
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawOver(state);
  }

  return { draw, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER };
}
