/* Built-in offline pack; assets and stories are data, not renderer code. */
(() => {
  const base=new URL('./',document.currentScript.src);
  window.SkyContent={base,data:null};
  window.SkyContent.ready=fetch(new URL('content/sky-post.json',base)).then(r=>{
    if(!r.ok)throw new Error('The Sky Post world could not be loaded');return r.json();
  }).then(pack=>{
    if(pack.schema!==1||pack.levels.length!==4)throw new Error('Unsupported world format');
    const hosts=new Set(['ko-fi.com','www.ko-fi.com','patreon.com','www.patreon.com','gumroad.com','www.gumroad.com','buy.stripe.com','paypal.me','www.paypal.com']);
    const labels={tip:'Support Pip',membership:'Supporter membership',shop:'Visit the shop'},seen=new Set();
    window.SkyContent.creatorLinks=(Array.isArray(pack.creator_links)?pack.creator_links:[]).filter(e=>{try{if(!e||!labels[e.id]||seen.has(e.id)||typeof e.url!=='string'||e.url.length>1000||/\s/.test(e.url))return false;const u=new URL(e.url);if(u.protocol!=='https:'||u.username||u.password||u.port&&u.port!=='443'||!hosts.has(u.hostname)&&!u.hostname.endsWith('.gumroad.com'))return false;seen.add(e.id);return true;}catch(_){return false;}}).map(e=>({...e,label:labels[e.id]}));
    window.SkyContent.data=pack;return pack;
  });
})();
