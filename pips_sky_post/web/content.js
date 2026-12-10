/* Built-in offline pack; assets and stories are data, not renderer code. */
(() => {
  const base=new URL('./',document.currentScript.src);
  window.SkyContent={base,data:null};
  window.SkyContent.ready=fetch(new URL('content/sky-post.json',base)).then(r=>{
    if(!r.ok)throw new Error('The Sky Post world could not be loaded');return r.json();
  }).then(pack=>{
    if(pack.schema!==1||pack.levels.length!==4)throw new Error('Unsupported world format');
    window.SkyContent.data=pack;return pack;
  });
})();
