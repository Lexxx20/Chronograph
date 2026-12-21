'use strict';

const resultIcons = [
  'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M9 9l6 6m0-6-6 6',
  'M9 16c0-3-4-3-4-8a7 7 0 0 1 14 0c0 5-4 5-4 8H9z M9 19h6m-5 3h4'
];

function resultStats(score,hints) {
  const count=10-score;
  return '<dl class="score-stats">'+['Ошибок','Подсказок'].map((label,i)=>{
    const icon=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${resultIcons[i]}"/></svg>`;
    const action=!i && count ? `<button type="button" data-action="review-errors" aria-controls="daily-errors"
      aria-label="Разобрать ${count} ${count===1?'ошибку':count<5?'ошибки':'ошибок'}">Ошибки →</button>` : '';
    return `<div><dt>${action || icon+label}</dt><dd>${i?hints:count}</dd></div>`;
  }).join('')+'</dl>';
}

function resultCard({title,date,score,hints=0,daily=false}) {
  const canvas=document.createElement('canvas');
  canvas.width=1080;
  const ctx=canvas.getContext('2d');
  // Resolve the current theme on export, even if the result was opened earlier.
  const css=getComputedStyle((daily && document.querySelector(".daily-summary .score-card")) || document.documentElement);
  const color=name=>css.getPropertyValue('--'+name).trim();
  const titleFont=document.documentElement.dataset.heading==='sans'?'bold 53px system-ui,sans-serif':'bold 53px Georgia, serif';
  ctx.font=titleFont;
  const lines=[];
  let line='';
  for(const word of title.split(/\s+/)){
    const next=line?line+' '+word:word;
    if(line && ctx.measureText(next).width>936){lines.push(line);line=word;}
    else line=next;
  }
  lines.push(line);
  const top=247+(lines.length-1)*63;
  canvas.height=top+383;
  function text(value,x,y,font,tone,align='left',width=936){
    ctx.font=font;
    ctx.fillStyle=color(tone);
    ctx.textAlign=align;
    ctx.fillText(value,x,y,width);
  }
  function box(x,y,w,h,r,tone){
    ctx.beginPath();
    ctx.moveTo(x+r,y);
    ctx.arcTo(x+w,y,x+w,y+h,r);
    ctx.arcTo(x+w,y+h,x,y+h,r);
    ctx.arcTo(x,y+h,x,y,r);
    ctx.arcTo(x,y,x+w,y,r);
    ctx.fillStyle=color(tone);
    ctx.fill();
  }
  ctx.fillStyle=color('paper');
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.strokeStyle=color('result-rule');
  ctx.lineWidth=2;
  ctx.strokeRect(30,30,1020,canvas.height-60);
  ctx.beginPath();ctx.moveTo(72,124);ctx.lineTo(1008,124);ctx.stroke();
  text('◈',70,96,'40px Georgia,serif','green');
  text('Хронограф',116,96,'bold 38px Georgia,serif','ink');
  text(date,1008,94,'600 27px system-ui,sans-serif','muted','right',530);
  lines.forEach((value,i)=>text(value,72,194+i*63,titleFont,'ink'));
  box(72,top,936,186,22,'result-bg');
  text(score+' / 10',110,top+109,'bold 84px system-ui,sans-serif','result-ink','left',360);
  text('верных ответов',970,top+104,'600 38px system-ui,sans-serif','result-ink','right');
  if(document.documentElement.dataset.score==='continuous'){
    box(110,top+137,860,14,4,'result-track');
    if(score)box(110,top+137,86*score,14,4,'result-fill');
  }else for(let i=0;i<10;i++)box(110+87*i,top+137,77,14,4,i<score?'result-fill':'result-track');
  ['Ошибок','Подсказок'].forEach((label,i)=>{
    const x=72+478*i, y=top+206, tone=i?'hint':'error';
    box(x,y,458,105,18,tone+'-bg');
    ctx.save();ctx.translate(x+28,y+32);ctx.scale(1.7,1.7);
    ctx.strokeStyle=color(tone+'-ink');
    ctx.lineWidth=2;ctx.lineJoin='round';ctx.lineCap='round';
    ctx.stroke(new Path2D(resultIcons[i]));ctx.restore();
    text(label,x+84,y+65,'600 33px system-ui,sans-serif',tone+'-ink');
    text(i?hints:10-score,x+428,y+71,'bold 51px system-ui,sans-serif',tone+'-ink','right');
  });
  return canvas;
}

async function exportResultCard(card, action) {
  const canvas = resultCard(card);
  if (typeof window.ChronographAndroid?.exportResultImage === 'function') {
    if (!window.ChronographAndroid.exportResultImage(canvas.toDataURL('image/png').split(',')[1],action==='copy')) {
      throw new Error('PNG export failed');
    }
    return '';
  }
  const blob = new Promise((resolve,reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('PNG export failed')), 'image/png'));
  if (action==='copy') {
    await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
    return 'Карточка скопирована.';
  }
  const file = new File([await blob],'chronograph-result.png',{type:'image/png'});
  if (navigator.canShare?.({files:[file]})) {
    try {
      await navigator.share({files:[file]});
      return '';
    } catch (error) {
      if (error.name==='AbortError') return '';
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30_000);
  return 'Карточка скачана.';
}
