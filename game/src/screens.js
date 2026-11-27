// Illustrated title and two distinct outcomes; the same character artists as play.
import { drawTurkey } from './turkey.js';
import { drawFarmer, netHoopPosition } from './farmer.js';
import { drawBackdrop, drawGround } from './world.js';
import { panel, text } from './hud.js';

function button(ctx, label, x, y, w = 370) {
  ctx.fillStyle = '#6d3225'; ctx.beginPath(); ctx.roundRect(x, y + 5, w, 48, 12); ctx.fill();
  ctx.fillStyle = '#ffc94a'; ctx.beginPath(); ctx.roundRect(x, y, w, 48, 12); ctx.fill();
  text(ctx, label, x + w / 2, y + 31, 18, '#3a1d17', 'center');
}
function pose(clock, mood = 'happy', scale = 1) {
  return { phase: clock * 2, mood, scale, alpha: 1, blink: false, noShadow: scale > 1 };
}
export function drawTitle(ctx, clock) {
  drawBackdrop(ctx, 0, clock); drawGround(ctx, 0);
  panel(ctx, 35, 30, 890, 440, 'rgba(48,25,29,.52)');
  text(ctx, 'A SMALL BIRD. A BIG ESCAPE.', 76, 75, 14, '#ffd184');
  text(ctx, 'GOBBLE', 72, 156, 78, '#fff4dc');
  text(ctx, 'RUN', 72, 237, 92, '#ffc94a');
  text(ctx, 'THE GREAT THANKSGIVING ESCAPE', 78, 275, 16, '#ffd7ac');
  text(ctx, 'Dinner is cancelled. You have other plans.', 78, 308, 16);
  button(ctx, 'CLICK OR PRESS ENTER TO RUN →', 76, 339, 445);
  text(ctx, 'SPACE / ↑ / W / CLICK   jump + wing-flap', 78, 415, 13);
  text(ctx, '↓ / S   duck     P   pause     M   mute', 78, 440, 13, '#ffd7ac');
  // Medallion, leaf rays, then a large portrait of our escape artist.
  ctx.fillStyle = 'rgba(255,201,74,.18)'; ctx.beginPath(); ctx.arc(735, 247, 151, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d68d4c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(735, 247, 142, 0, Math.PI * 2); ctx.stroke();
  drawTurkey(ctx, 738, 372, pose(clock, 'run', 2.55));
  text(ctx, '100% FREE-RANGE COURAGE', 735, 415, 12, '#ffd184', 'center');
  text(ctx, '1,200 m to freedom  •  3 lives  •  absolutely no stuffing', 480, 508, 14, '#fff0d3', 'center');
}
export function drawEnd(ctx, g, clock) {
  const escaped = g.state === 'escaped';
  drawBackdrop(ctx, g.scroll, clock, escaped ? undefined : 'dusk'); drawGround(ctx, g.scroll);
  if (escaped) {
    ctx.fillStyle = '#69904e'; ctx.fillRect(0, 430, 960, 110);
    for (let i = 0; i < 40; i++) {
      const x = (i * 73 + 21) % 960, y = 444 + (i * 17) % 85;
      ctx.fillStyle = i % 2 ? '#ffe7a1' : '#e6a4ab'; ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
    }
    drawTurkey(ctx, 735, 436, pose(clock, 'happy', 1.8));
    text(ctx, 'SANCTUARY', 739, 208, 22, '#fff4dc', 'center');
    text(ctx, 'NO FORKS BEYOND THIS POINT', 739, 235, 11, '#ffda8b', 'center');
  } else {
    const fx = 650, fy = 435, angle = -.35, len = 95;
    drawFarmer(ctx, fx, fy, { mood: 'gloat', scale: 1.2, netAngle: angle, netLen: len, clock });
    const hoop = netHoopPosition(fx, fy, angle, len, 1.2);
    drawTurkey(ctx, hoop.x, hoop.y + 70, pose(clock, 'caught', .85));
    // Mesh in front of the turkey makes the catch unmistakable.
    ctx.strokeStyle = 'rgba(255,244,220,.65)'; ctx.lineWidth = 1.5;
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(hoop.x + i * 9, hoop.y); ctx.lineTo(hoop.x + i * 13, hoop.y + 72); ctx.stroke(); }
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(hoop.x, hoop.y + i * 16, 28 + i * 3, 5, 0, 0, Math.PI * 2); ctx.stroke(); }
  }
  panel(ctx, 42, 42, 515, 416, escaped ? 'rgba(30,62,43,.94)' : 'rgba(49,24,39,.94)');
  text(ctx, escaped ? 'THE TABLE CAN WAIT.' : 'SO CLOSE. SO STUFFED.', 74, 86, 14, '#ffc94a');
  text(ctx, escaped ? 'FREE AT' : 'OH,', 70, 155, 60);
  text(ctx, escaped ? 'LAST!' : 'GOBBLES!', 70, 219, 60, escaped ? '#c9e883' : '#ff9b74');
  text(ctx, escaped ? 'A meadow. A sunset. Not a gravy boat.' : 'The farmer won this round. Not the next.', 75, 255, 15);
  text(ctx, `SCORE  ${g.score.toLocaleString('en-US')}`, 75, 304, 28, '#ffc94a');
  text(ctx, `${Math.floor(g.distance)} m travelled    /    ${g.corn} corn collected`, 75, 336, 15);
  button(ctx, 'CLICK OR PRESS R TO TRY AGAIN →', 74, 366, 450);
  text(ctx, escaped ? 'ESCAPED · THE SANCTUARY FENCE' : 'CAUGHT · KEEP YOUR FEATHERS UP', 480, 506, 14, '#fff4dc', 'center');
}
export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(30,17,28,.65)'; ctx.fillRect(0, 0, 960, 540);
  panel(ctx, 260, 180, 440, 170); text(ctx, 'TAKE A BREATHER', 480, 236, 28, '#ffc94a', 'center');
  text(ctx, 'P / ESC / CLICK TO RESUME', 480, 285, 16, '#fff4dc', 'center');
}
