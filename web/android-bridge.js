'use strict';
// WebView transfers a single port to this top-level document after the local page loads.
(() => {
  if (location.origin !== 'https://appassets.androidplatform.net' ||
      location.pathname !== '/index.html' || window !== window.top) return;
  let port;
  const waiting=[];
  function send(data) {
    if (port) port.postMessage(JSON.stringify(data));
    else if (waiting.length<8) waiting.push(data);
    else return false;
    return true;
  }
  window.addEventListener('message', event=>{
    if (port || (event.source && event.source!==window) || event.data!=='chronograph-v1' || event.ports.length!==1) return;
    port=event.ports[0];
    port.onmessage=({data})=>{
      if(typeof data!=='string')return;
      if(data.startsWith('update:')){
        const [,tag,state]=data.split(':');
        return window.reportAppUpdate?.(tag,state);
      }
      if(data==='feedback:unavailable')return window.feedbackMailUnavailable?.();
      const end=data.indexOf(':',8);
      if(end<0)return;
      const field=data.slice(8,end), value=data.slice(end+1);
      if(data.startsWith('release:'))window.reportLatestRelease(Number(field),value||null);
      if(data.startsWith('profile:'))window.profileTransferResult(field,value);
    };
    for(const request of waiting)send(request);
    waiting.length=0;
  });
  window.ChronographAndroid=Object.freeze({
    // A mail draft requires a live connection at the time of the user's tap.
    composeFeedback:(title,body)=>!!port && send({action:'feedback',title,body}),
    setDarkTheme:dark=>send({action:'theme',dark}),
    cancelUpdate:()=>!!port && send({action:'cancelUpdate'}),
    checkLatestRelease:id=>send({action:'release',id}),
    exportResultImage:(png,copy)=>png.length<=2000000 && send({action:'image',png,copy})
  });
  window.ChronographProfile=Object.freeze({
    importProfile:()=>send({action:'import'}),
    exportProfile:text=>send({action:'export',text})
  });
})();
