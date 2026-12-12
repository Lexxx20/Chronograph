'use strict';

function resultCard({title,date,score,hints}) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  const ctx = canvas.getContext('2d');
  const titleFont = 'bold 53px Georgia, serif';
  ctx.font = titleFont;
  const lines = [];
  let line = '';
  for (const word of title.split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (line && ctx.measureText(next).width > 925) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  lines.push(line);
  const top = 255 + (lines.length-1)*60;
  canvas.height = top+300;
  ctx.fillStyle = '#172824';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.strokeStyle = '#506c61';
  ctx.lineWidth = 2;
  ctx.strokeRect(32,32,1016,canvas.height-64);

  ctx.fillStyle = '#aed9c3';
  ctx.font = '32px Georgia, serif';
  ctx.fillText('◈',68,96);
  ctx.fillStyle = '#faf1dd';
  ctx.font = 'bold 36px Georgia, serif';
  ctx.fillText('Хронограф',108,96);
  ctx.font = '25px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#d7bd93';
  ctx.fillText(date,1006,94);
  ctx.textAlign = 'left';

  ctx.strokeStyle = '#506c61';
  ctx.beginPath();
  ctx.moveTo(70,124);
  ctx.lineTo(1008,124);
  ctx.stroke();
  ctx.fillStyle = '#faf1dd';
  ctx.font = titleFont;
  lines.forEach((text,index)=>ctx.fillText(text,70,195+index*60));

  for (let index=0; index<10; index++) {
    ctx.fillStyle = index < score ? '#aed9c3' : '#39554b';
    ctx.fillRect(72+index*95,top,82,12);
  }
  ctx.fillStyle = '#faf1dd';
  ctx.font = 'bold 116px Georgia, serif';
  ctx.fillText(String(score),67,top+145);
  const scoreWidth = ctx.measureText(String(score)).width;
  ctx.font = '40px Georgia, serif';
  ctx.fillText('/ 10',85+scoreWidth,top+137);
  ctx.fillStyle = '#aed9c3';
  ctx.font = '27px system-ui, sans-serif';
  ctx.fillText('верных ответов',74,top+200);
  ctx.textAlign = 'right';
  ctx.fillText('Ошибок  '+(10-score),1006,top+112);
  ctx.fillText('Подсказок  '+hints,1006,top+160);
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
