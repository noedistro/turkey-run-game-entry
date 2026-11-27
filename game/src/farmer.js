// farmer.js — Farmer Bramwell Crumb. Owns the farmer AI only: four visible
// states (PATROL / SEARCH / CHASE / CORNER), suspicion, the telegraphed lunge.
// Pure logic: no drawing, no DOM. The farmer runs behind the turkey on the
// same ground line; the gap in metres is the core tension.
import { FARMER, PX_PER_M } from './config.js';
import { clamp } from './utils.js';

export function createFarmer() {
  return {
    x: -FARMER.startGapM * PX_PER_M, // starts 8 m behind the turkey
    state: 'PATROL',
    suspicion: 0, // 0..1; full means the farmer has spotted Giblet
    speed: 0,
    lungeAt: 0, // when a telegraphed lunge connects (CORNER only)
    trippedUntil: 0,
    lastSeenX: 0, // where the farmer searches after losing the trail
  };
}

export function gapM(farmer, turkey) {
  return (turkey.x - farmer.x) / PX_PER_M;
}

export function farmerStateWord(state) {
  if (state === 'CHASE') return '!';
  if (state === 'SEARCH') return '?';
  if (state === 'CORNER') return 'GOTCHA!';
  return '...';
}

function moveFarmer(farmer, dt) {
  const speed = Math.min(farmer.speed, FARMER.maxSpeedPxPerSec);
  farmer.x += speed * dt;
}

// One AI step. `turkey` is the player state; `opts` is
// { now, turkeySpeed, turkeyHidden, turkeyVisible, turkeySlowed }.
// Returns an event string ('spotted' | 'searching' | 'corner' |
// 'lunge-missed' | 'caught') or null.
export function updateFarmer(farmer, turkey, dt, opts) {
  const now = (opts && opts.now) || 0;
  const step = Number.isFinite(dt) ? clamp(dt, 0, 1) : 0;
  const turkeySpeed = (opts && opts.turkeySpeed) || 260;
  const hidden = !!(opts && opts.turkeyHidden);
  const visible = opts ? opts.turkeyVisible !== false : true;
  const slowed = !!(opts && opts.turkeySlowed);

  if (farmer.state !== 'PATROL' && farmer.state !== 'SEARCH'
    && farmer.state !== 'CHASE' && farmer.state !== 'CORNER') {
    farmer.state = 'PATROL'; // unknown state: fail safe, never throw
  }

  if (farmer.state === 'CORNER') {
    farmer.speed = 0; // wind-up: the farmer plants his feet and glares
    if (now >= farmer.lungeAt && farmer.lungeAt > 0) {
      if (!turkey.grounded) {
        // The turkey jumped clean over the lunge: the farmer trips.
        farmer.x -= FARMER.tripGapBonusM * PX_PER_M;
        farmer.state = 'PATROL';
        farmer.suspicion = 0.3;
        farmer.trippedUntil = now + 1500;
        farmer.lungeAt = 0;
        return 'lunge-missed';
      }
      return 'caught';
    }
    return null;
  }

  if (farmer.state === 'SEARCH') {
    farmer.speed = 0; // stopped at the last seen spot, looking left and right
    if (!hidden && visible && gapM(farmer, turkey) < 12) {
      farmer.state = 'CHASE';
      farmer.suspicion = 1;
      return 'spotted';
    }
    farmer.suspicion -= FARMER.suspicionDecayPerSec * step;
    if (farmer.suspicion <= 0) {
      farmer.suspicion = 0;
      farmer.state = 'PATROL';
    }
    return null;
  }

  if (farmer.state === 'CHASE') {
    farmer.speed = turkeySpeed * FARMER.chaseFactor;
    moveFarmer(farmer, step);
    if (hidden) {
      // Lost the trail mid-chase: stop and search where he last saw Giblet.
      farmer.state = 'SEARCH';
      farmer.lastSeenX = turkey.x;
      return 'searching';
    }
    if (gapM(farmer, turkey) <= 0) return 'caught';
    if (gapM(farmer, turkey) < FARMER.cornerGapM && slowed) {
      farmer.state = 'CORNER';
      farmer.lungeAt = now + FARMER.lungeTelegraphMs;
      return 'corner';
    }
    if (gapM(farmer, turkey) > FARMER.safeGapM) {
      farmer.state = 'PATROL';
      farmer.suspicion = 0.5; // suspicion halves when the trail goes cold
    }
    return null;
  }

  // PATROL: slightly slower than the turkey, so the gap slowly grows.
  farmer.speed = turkeySpeed * FARMER.patrolFactor;
  moveFarmer(farmer, step);
  if (visible && !hidden) {
    farmer.suspicion += FARMER.suspicionFillPerSec * step;
    if (farmer.suspicion >= 1) {
      farmer.suspicion = 1;
      farmer.state = 'CHASE';
      return 'spotted';
    }
  } else {
    farmer.suspicion = Math.max(0, farmer.suspicion - FARMER.suspicionDecayPerSec * step);
  }
  return null;
}

// Called when the turkey takes a hit: the farmer closes in by a fixed chunk.
export function farmerClosesIn(farmer, metres) {
  farmer.x += metres * PX_PER_M;
}

// Called when the turkey grabs corn: a little "corn courage" opens the gap.
export function farmerFallsBack(farmer, metres) {
  farmer.x -= metres * PX_PER_M;
}
