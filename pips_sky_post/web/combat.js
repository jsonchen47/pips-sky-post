/* Combat is a view of one committed review. It cannot change the hit meter or rewards. */
(() => {
  'use strict';
  const IMPACT = .24;
  const DURATION = .78;
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => 1 - (1 - t) ** 3;

  function duration(action) {
    return action.result === 'victory' ? (action.gift ? 1.6 : .95) : DURATION;
  }

  function exchange(effect, boss, previousBoss, cardKind, equipped) {
    const result = effect.boss_event;
    const outfit = [...equipped].reverse().find(item => item === 'star' || item === 'dragon');
    const weapon = outfit === 'star' ? 'laser' : outfit === 'dragon' ? 'flame' : 'boomerang';
    if (result === 'strike' || result === 'hit' || result === 'victory') {
      return {
        kind: effect.boss_name, result, elapsed: 0, weapon,
        gift: result === 'victory' ? effect.wardrobe_unlock : null,
        guarded: result === 'strike' && (effect.shield_used || (effect.card_kind || cardKind) === 'new'),
      };
    }
    if (effect.kind === 'success' && boss && boss === previousBoss) {
      return {kind: boss, result: 'glance', elapsed: 0, weapon};
    }
    return null;
  }

  function pose(action, staticMotion) {
    if (!action || staticMotion) return {x: 0, y: 0, angle: 0, opacity: 1, attack: false};
    const {elapsed, result} = action;
    if (result === 'strike') {
      const lunge = Math.sin(Math.PI * clamp(elapsed / .48, 0, 1));
      return {x: -18 * lunge, y: 3 * lunge, angle: 0, opacity: 1, attack: elapsed < .47, jaw: -30 * lunge};
    }
    const t = clamp((elapsed - IMPACT) / (DURATION - IMPACT), 0, 1);
    const recoil = Math.sin(Math.PI * t) * (1 - t) * (result === 'glance' ? 13 : 32);
    const retreat = result === 'victory' ? ease(clamp((elapsed - IMPACT) / .39, 0, 1)) : 0;
    return {x: recoil + 110 * retreat, y: -recoil * .35 + 58 * retreat, angle: recoil * .5, opacity: 1 - retreat, attack: false};
  }

  function fire(from, to, width, time, art = 'dragon-fire') {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const angle = Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI;
    const reach = Math.max(6, length * ease(clamp((time - .05) / (IMPACT - .05), 0, 1)));
    const flicker = Math.sin(time * 52) * 4;
    const tail = width + flicker;
    return `<g data-combat-art="${art}" transform="translate(${from.x} ${from.y}) rotate(${angle})">
      <path d="M0 0 C${reach*.24} ${-width*.45} ${reach*.69} ${-width*.36} ${reach*.9} ${-tail}
        Q${reach*.89} ${-tail*.55} ${reach} ${-tail*.62} Q${reach*.96} ${-tail*.21} ${reach*.91} ${-tail*.15}
        Q${reach} ${tail*.16} ${reach*.98} ${tail*.63} Q${reach*.9} ${tail*.4} ${reach*.77} ${tail}
        Q${reach*.61} ${tail*1.02} ${reach*.64} ${tail*.67} Q${reach*.38} ${width*.6} 0 0Z" fill="#ee6d3f"/>
      <path d="M0 0 Q${reach*.44} ${-width*.35} ${reach*.83} ${-tail*.53}
        L${reach*.77} ${-tail*.19} Q${reach*.95} ${-tail*.24} ${reach*.96} ${tail*.25}
        Q${reach*.85} ${tail*.54} ${reach*.73} ${tail*.39} Q${reach*.42} ${width*.43} 0 0Z" fill="#ffbb59"/>
      <path d="M0 0Q${reach*.41} -4 ${reach*.76} -8L${reach*.71} -2Q${reach*.87} -5 ${reach*.91} 4Q${reach*.67} 13 0 0Z" fill="#fff0b8"/>
      <circle cx="${reach*.78}" cy="${-tail*1.28}" r="3" fill="#ffd17a"/><circle cx="${reach*.94}" cy="${tail*1.18}" r="2.5" fill="#f09962"/><circle cx="${reach*.65}" cy="${tail*1.25}" r="2" fill="#ffd17a"/>
    </g>`;
  }

  function beam(from, to, time, art = 'alien-beam') {
    const t = ease(clamp((time - .05) / (IMPACT - .05), 0, 1));
    return `<g data-combat-art="${art}" fill="none" stroke-linecap="round">
      <path d="M${from.x} ${from.y}L${mix(from.x,to.x,t)} ${mix(from.y,to.y,t)}" stroke="#6cdbc9" stroke-width="17" opacity=".5"/>
      <path d="M${from.x} ${from.y}L${mix(from.x,to.x,t)} ${mix(from.y,to.y,t)}" stroke="#d6fff0" stroke-width="4"/>
      <circle cx="${from.x}" cy="${from.y}" r="10" stroke="#aff9e0" stroke-width="2"/>
    </g>`;
  }

  function spark(at, t, radius, colour) {
    const rays = Array.from({length: 6}, (_, i) => {
      const angle = i * Math.PI / 3 + .33;
      const x = Math.cos(angle), y = Math.sin(angle);
      return `M${x * radius * .48} ${y * radius * .48}l${x * radius * .52} ${y * radius * .52}`;
    }).join('');
    return `<g data-combat-art="impact" transform="translate(${at.x} ${at.y})" opacity="${t}">
      <path d="${rays}" stroke="${colour}" stroke-width="3" stroke-linecap="round"/>
      <circle r="${radius*.25}" fill="none" stroke="${colour}" stroke-width="2"/>
    </g>`;
  }

  function explosion(at, seconds, reduced) {
    const age = clamp(seconds / .62, 0, 1);
    const spread = reduced ? .7 : ease(age);
    const alpha = reduced ? .94 : 1 - age;
    const colors = ['#ffdda2', '#f3a458', '#cf7060', '#fff3c3'];
    const shards = Array.from({length: 16}, (_, i) => {
      const radians = i * Math.PI / 8 + .12;
      const distance = (48 + (i % 5) * 12) * spread;
      const x = Math.cos(radians) * distance, y = Math.sin(radians) * distance;
      return `<path d="m${x} ${y} -5 7 10-2 3-8z" fill="${colors[i % colors.length]}"/>`;
    }).join('');
    return `<g data-combat-art="victory-burst" transform="translate(${at.x} ${at.y})" opacity="${alpha}">
      <circle r="${18 + 59 * spread}" fill="none" stroke="#ffcf8e" stroke-width="${4 * alpha + 1}"/>
      <circle r="${15 + 35 * spread}" fill="#f39265" opacity=".38"/>
      <path d="M0-29l7 19 24-1-19 13 9 22-20-13-19 15 6-23-21-10 24-2Z" fill="#ffe3a4" opacity="${alpha}"/>
      ${shards}
    </g>`;
  }

  function effects(action, pip, mouth, target, reduced) {
    if (!action) return '';
    const t = reduced ? IMPACT + .03 : action.elapsed;
    const impact = t >= IMPACT;
    const alpha = clamp(1 - (t - IMPACT) / .34, 0, 1);
    if (action.result === 'strike') {
      const width = 29;
      const trail = t < .46
        ? (action.kind === 'dragon' ? fire(mouth, pip, width, t) : beam(mouth, pip, t))
        : '';
      const guard = action.guarded && impact
        ? `<circle data-combat-art="guard" cx="${pip.x}" cy="${pip.y}" r="28" stroke="#cdf6e9" stroke-width="4" fill="#aaf4e8" fill-opacity=".22"/>`
        : '';
      return `<g opacity="${impact ? alpha : 1}">${trail}${guard}</g>`;
    }
    const outbound = t <= IMPACT;
    const progress = outbound ? clamp(t / IMPACT, 0, 1) : clamp((t - IMPACT) / (DURATION - IMPACT), 0, 1);
    const blend = outbound ? progress : 1 - progress;
    const arc = Math.sin(Math.PI * progress) * (outbound ? -38 : 24);
    const x = mix(pip.x + 12, target.x, blend);
    const y = mix(pip.y, target.y, blend) + arc;
    const boomerang = `<g data-combat-art="boomerang" transform="translate(${x} ${y}) rotate(${t * 1550})" opacity="${outbound ? 1 : 1 - progress*.75}">
      <path d="M-17 7Q-13-6 1-13q9-4 17 1-10 4-15 12l-3 11q-7 6-8-4l3-8Z" fill="#e9a861" stroke="#412e46" stroke-width="2"/>
      <path d="M-12 5Q-6-6 11-11" fill="none" stroke="#fff0ad" stroke-width="2" stroke-linecap="round"/>
    </g>`;
    const source = {x: pip.x + 12, y: pip.y - (action.weapon === 'laser' ? 18 : 0)};
    let projectile = boomerang;
    if (action.weapon === 'flame') projectile = t < .47
      ? `<g opacity="${impact ? alpha : 1}">${fire(source, target, 21, t, 'pip-fire')}</g>` : '';
    if (action.weapon === 'laser') projectile = t < .46
      ? `<g opacity="${impact ? alpha : 1}">${beam(source, target, t, 'pip-laser')}</g>` : '';
    if (action.result === 'victory' && impact) {
      const burst = t < .86 ? explosion(target, t - IMPACT, reduced) : '';
      return burst + (t < .47 ? projectile : '');
    }
    return projectile + (impact && alpha > 0 ? spark(target, alpha, action.result === 'glance' ? 25 : 39, action.kind === 'alien' ? '#c8fff0' : '#ffe0a0') : '');
  }

  window.SkyCombat = {IMPACT, duration, exchange, pose, effects};
})();
