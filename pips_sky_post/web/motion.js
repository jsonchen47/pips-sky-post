/* Presentation only: moving scenery never advances the review journal. */
(() => {
  'use strict';
  const canCruise=(s,hidden=false,reduced=false)=>!!s&&s.active&&!hidden&&!reduced&&!s.overview&&!s.paused&&!s.blocked&&s.view==='flight'&&s.side==='question'&&s.flight.phase==='flying';
  function nextPost(distance){const next=(Math.floor(distance/100)+1)*100;return {next,remaining:next-distance,progress:distance%100};}
  window.SkyMotion={canCruise,nextPost};
})();
