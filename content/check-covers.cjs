'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      return u.hostname==='localhost'?r.fulfill({path:path.join(__dirname,'../web',u.pathname==='/'?'index.html':u.pathname)}):r.abort();
    });
    await page.clock.setFixedTime(new Date('2026-12-16T08:00:00Z'));
    await page.goto('http://localhost/');
    await page.waitForSelector('.issue-illustration',{timeout:5000});
    assert.equal(await page.locator('#daily-title').innerText(),'Как железные дороги изменили XIX век');
    const count=await page.evaluate(async()=>{
      const img=new Image();
      img.src='epoch-art.png';
      await img.decode();
      if(img.width*2!==img.height*3)throw Error('Invalid epoch sheet');
      for(const [id,name] of Object.entries({'inca-empire':'andes','brazil-empire':'rio','spartan-life':'hoplites','maya-tikal':'maya',
        'day-2027-07-31':'korea',
        'viking-world':'nordic',
        'viking-north-atlantic':'nordic',
        'culloden':'highlands',
        'holiday-01-18':'highlands',
        'holiday-04-04':'highlands',
        'holiday-08-30':'highlands',
        'summer-route-32':'printing',
        'day-2027-10-05':'printing',
        'russian-art':'stage',
        'holiday-03-27':'stage',
        'summer-route-23':'stage',
        'polynesia':'polynesia',
        'siberia':'siberia',
        'russia-frontiers':'siberia',
        'holiday-12-19':'sitka',
        'mexico-republic':'mexicoind',
        'spanish-american-independence':'andescampaign',
        'russia-caucasus':'darial',
        'balkan-states':'danube',
        'southeast-ports':'malacca',
        'day-2027-10-19':'treatyports',
        'day-2027-11-08':'treatyports',
        'day-2027-09-29':'treatyports',
        'napoleonic-europe':'napoleon',
        'day-2027-09-17':'napoleon',
        'day-2027-12-26':'napoleon',
        'holiday-04-18':'peipus',
        'holiday-09-21':'kulikovo',
        'day-2027-10-29':'ottomans',
        'summer-papyri':'papyrus',
        'day-2027-08-10':'japan',
        'summer-india-craft':'india',
        'day-2027-10-15':'kongo',
        'hansa':'hanse',
        'day-2027-09-20':'town',
        'crimean-shores':'sail',
        'day-2027-12-13':'rail',
        'day-2027-10-26':'steppe'})){
        if(panoramaIds.get(id)!==name)throw Error('Incorrect regional art for '+id);
      }
      const additions={
        decembrists: ['decembrists', 'holiday-12-14'],
        cinema: ['photography-cinema'],
        hantomb: ['han-tombs'],
        electricity: ['electric-city'],
        beethoven: ['holiday-03-26'],
        jester: ['april-jokes'],
        election: ['lublin-union'],
        chess: ['holiday-07-20'],
        yorktown: ['holiday-10-19'],
        excavation: ['day-2027-11-07'],
        picchu: ['day-2027-11-27'],
        phonograph: ['holiday-12-07'],

        cahokia: ['mississippian-mounds'],
        broadway: ['day-2027-08-13', 'day-2027-11-21', 'summer-route-29'],
        americas: ['day-2027-09-02', 'day-2027-11-01', 'day-2027-12-11'],
        yokohama: ['day-2027-08-20', 'summer-route-59'],
        alexander: ['alexander-campaign', 'hellenistic-heirs'],
        hoplites: ['spartan-life', 'greco-persian-wars'],
        london: ['tudor-court', 'britain-stuart', 'holiday-11-05'],
        hanse: ['hansa'],
        scribe: ['maya-copan', 'summer-maya-sign', 'medieval-0525', 'day-2027-09-18'],
        samurai: ['samurai-shoguns'],
        marathas: ['summer-route-35'],
        truso: ['old-prussians'],

        ireland: ['patrick-ireland'],
        grunwald: ['holiday-07-15'],
        palmares: ['holiday-11-20'],
        aachen: ['charlemagne'],
        orleans: ['hundred-years-war'],
        qin: ['qin-empire'],
        kongo: ['day-2027-10-15'],
        quebec: ['holiday-07-01'],
        impressionists: ['impressionist-art'],
        mills: ['day-2027-07-06'],
        pirates: ['holiday-09-19'],
        university: ['holiday-01-25', 'holiday-2028-01-25'],

        pharos: ['egypt-ptolemies', 'alexandrian-science', 'day-2027-07-29', 'day-2027-08-18', 'day-2027-10-17', 'day-2027-11-06', 'day-2027-11-26', 'day-2027-12-16', 'day-2027-09-27', 'day-2027-09-07'],
        han: ['han-confucian', 'summer-china-throne', 'day-2027-07-05', 'day-2027-07-25', 'day-2027-08-14', 'day-2027-09-23', 'day-2027-11-22', 'han-inventions', 'day-2027-09-03'],
        ashoka: ['india-maurya', 'ashoka-edicts', 'day-2027-07-13', 'day-2027-08-02', 'day-2027-11-10', 'day-2027-08-22'],
        cairo: ['geniza-merchants', 'mamluk-sultans', 'day-2027-09-13', 'mamluk-cairo', 'day-2027-11-12', 'day-2027-07-15'],
        baghdad: ['abbasid-baghdad', 'medieval-0606', 'medieval-0630', 'day-2027-12-22', 'day-2027-10-03', 'day-2027-12-02'],
        normans: ['hastings', 'medieval-0513', 'day-2027-08-31', 'day-2027-10-10', 'day-2027-11-19'],
        gupta: ['gupta-india', 'india-learning', 'day-2027-12-20', 'day-2027-10-21'],
        garibaldi: ['unifying-italy', 'holiday-06-02'],
        ottomans: ['ottoman-rise', 'habsburg-ottoman', 'day-2027-10-29', 'day-2027-12-08', 'day-2027-12-28'],
        plaza: ['day-2027-10-02', 'day-2027-12-01', 'day-2027-12-21', 'spain-america', 'day-2027-11-11'],
        fez: ['day-2027-08-04', 'day-2027-10-23', 'medieval-0624'],
        lepanto: ['holiday-10-07'],
        union: ['us-civil-war', 'holiday-04-09'],
        hospital: ['crimean-war', 'holiday-05-12'],

        sejm: ['holiday-05-03', 'holiday-11-11'],
        diplomacy: ['holiday-06-09', 'holiday-03-30'],
        messolonghi: ['holiday-03-25'],
        helsinki: ['holiday-12-06'],
        lucerne: ['holiday-08-01'],
        meiji: ['meiji-transformation', 'meiji-life'],
        taino: ['taino-caribbean', 'holiday-10-12'],
        cabildo: ['holiday-05-25'],
        balkans: ['medieval-0516'],
        prussia: ['germany-unification', 'holiday-10-03'],
        cable: ['holiday-05-17'],
        toledo: ['iberian-kingdoms'],
        bastille: ['holiday-07-14', 'french-revolution'],
        sepoys: ['indian-rebellion', 'holiday-08-15']
      };
      for(const [name,ids] of Object.entries(additions)){
        if(ids.some(id=>panoramaIds.get(id)!==name) || [...panoramaIds].filter(([id,x])=>!id.startsWith('cal28-') && id!=='athens-1896' && x===name).length!==ids.length)
          throw Error('Incorrect cover assignments for '+name);
      }
      const individual={'swahili-ports': 'kilwa', 'medieval-0609': 'swahili', 'ethiopian-churches': 'lalibela', 'mogul-rulers': 'agra', 'holiday-02-26': 'goldrush', 'holiday-05-11': 'sheriff', 'holiday-07-24': 'plains', 'holiday-10-06': 'freedom', 'holiday-2028-02-23': 'sevastopol', 'republic-power': 'senate', 'rome-augustus': 'augustus', 'holiday-08-22': 'flags'};
      for(const [id,name] of Object.entries(individual)){
        if(panoramaIds.get(id)!==name || [...panoramaIds].filter(([id,x])=>!id.startsWith('cal28-') && id!=='athens-1896' && x===name).length!==1)
          throw Error('Expected exclusive cover for '+id);
      }
      const seen=new Set(), festive=new Set();
      for (const [date,object] of Object.entries({'02-06':'49254','02-14':'436322','03-14':'200941','07-08':'453209'})) {
        if (coverObjects.get('holiday-'+date)!==object) throw Error('Missing museum cover for '+date);
      }
      const expected={...{"again29-436":"april-29-01.svg","again29-283":"april-29-02.svg","order29-16":"april-29-03.svg","again29-216":"april-29-04.svg","again29-170":"april-29-05.svg","again29-266":"april-29-06.svg","again29-362":"april-29-07.svg","holiday-2029-04-08":"april-29-08.svg","again29-050":"april-29-09.svg","again29-110":"april-29-10.svg","order29-29":"april-29-11.svg","holiday-2029-04-12":"april-29-12.svg","again29-447":"april-29-13.svg","again29-381":"april-29-14.svg","again29-022":"april-29-15.svg","again29-260":"april-29-16.svg","order29-42":"april-29-17.svg","again29-159":"april-29-18.svg","again29-185":"april-29-19.svg","again29-229":"april-29-20.svg","again29-400":"april-29-21.svg","again29-214":"april-29-22.svg","order29-55":"april-29-23.svg","again29-013":"april-29-24.svg","again29-192":"april-29-25.svg","again29-228":"april-29-26.svg","again29-039":"april-29-27.svg","again29-430":"april-29-28.svg","order29-08":"april-29-29.svg","again29-207":"april-29-30.svg"},...{"again29-277":"march-29-01.svg","again29-156":"march-29-02.svg","again29-043":"march-29-03.svg","again29-139":"march-29-04.svg","order29-11":"march-29-05.svg","again29-340":"march-29-06.svg","again29-011":"march-29-07.svg","holiday-2029-03-08":"march-29-08.svg","again29-270":"march-29-09.svg","again29-102":"march-29-10.svg","order29-24":"march-29-11.svg","again29-349":"march-29-12.svg","again29-044":"march-29-13.svg","again29-085":"march-29-14.svg","again29-267":"march-29-15.svg","again29-318":"march-29-16.svg","again29-432":"march-29-17.svg","order29-37":"march-29-18.svg","again29-054":"march-29-19.svg","again29-142":"march-29-20.svg","again29-145":"march-29-21.svg","again29-166":"march-29-22.svg","order29-50":"march-29-23.svg","again29-053":"march-29-24.svg","again29-485":"march-29-25.svg","again29-333":"march-29-26.svg","again29-478":"march-29-27.svg","order29-03":"march-29-28.svg","again29-427":"march-29-29.svg","again29-383":"march-29-30.svg","again29-064":"march-29-31.svg"},...{"again29-144":"february-29-08.svg","order29-19":"february-29-09.svg","again29-413":"february-29-10.svg","again29-097":"february-29-11.svg","again29-052":"february-29-12.svg","again29-314":"february-29-13.svg","again29-075":"february-29-14.svg","again29-111":"february-29-15.svg","order29-32":"february-29-16.svg","again29-241":"february-29-17.svg","again29-352":"february-29-18.svg","again29-442":"february-29-19.svg","again29-428":"february-29-20.svg","order29-45":"february-29-21.svg","again29-078":"february-29-22.svg","holiday-2029-02-23":"february-29-23.svg","again29-245":"february-29-24.svg","again29-242":"february-29-25.svg","again29-154":"february-29-26.svg","again29-223":"february-29-27.svg","order29-58":"february-29-28.svg"},...{"again29-210":"february-29-01.svg","again29-193":"february-29-02.svg","again29-387":"february-29-03.svg","order29-06":"february-29-04.svg","again29-375":"february-29-05.svg","again29-184":"february-29-06.svg","again29-001":"february-29-07.svg"},...{"again29-279":"january-29-08.svg","again29-088":"january-29-09.svg","again29-100":"january-29-10.svg","order29-14":"january-29-11.svg","again29-093":"january-29-12.svg","again29-343":"january-29-13.svg","again29-157":"january-29-14.svg","again29-353":"january-29-15.svg","again29-027":"january-29-16.svg","order29-27":"january-29-17.svg","again29-399":"january-29-18.svg","again29-042":"january-29-19.svg","again29-305":"january-29-20.svg","again29-466":"january-29-21.svg","order29-40":"january-29-22.svg","again29-483":"january-29-23.svg","again29-282":"january-29-24.svg","again29-328":"january-29-25.svg","again29-297":"january-29-26.svg","again29-271":"january-29-27.svg","order29-53":"january-29-28.svg","again29-390":"january-29-29.svg","again29-002":"january-29-30.svg","again29-108":"january-29-31.svg"},...{"holiday-2029-01-01":"january-29-01.svg","again29-046":"january-29-02.svg","again29-065":"january-29-03.svg","order29-01":"january-29-04.svg","again29-086":"january-29-05.svg","again29-037":"january-29-06.svg","holiday-2029-01-07":"january-29-07.svg"},...{"holiday-2028-04-16": "festival-04-16.svg", "holiday-2028-05-01": "festival-05-01.svg", "holiday-2028-05-09": "festival-05-09.svg", "holiday-2028-06-12": "festival-06-12.svg", "holiday-2028-07-08": "festival-07-08.svg", "holiday-2028-09-01": "festival-09-01.svg", "holiday-2028-10-05": "festival-10-05.svg", "holiday-2028-11-04": "festival-11-04.svg", "holiday-2028-12-12": "festival-12-12.svg", "holiday-2028-12-31": "festival-12-31.svg"},defenders:'borodino.jpg','summer-route-38':'borodino.jpg','holiday-2028-01-07':'christmas.svg','holiday-02-09':'venice.jpg','holiday-05-27':'neva.jpg','holiday-09-08':'borodino.jpg','holiday-09-11':'moscow.jpg','holiday-10-31':'halloween.jpg','holiday-11-02':'marigolds.jpg',christmas:'christmas.svg','day-2027-12-25':'christmas.svg',women:'march.svg','rus-victories':'victories.svg','day-2027-11-04':'unity.svg'};
      async function check(root,d){
        const art=root.querySelector('.issue-illustration');
        if(getComputedStyle(art.querySelector('img')).objectFit!=='contain' ||
           Math.abs(art.clientHeight-art.clientWidth*213/864)>1)throw Error('Cropped cover: '+d.id);
        if(d.id==='summer-route-38' && (occasion(d) || root.querySelector('.issue-card[data-holiday]:not([data-holiday=""])')))throw Error('Unexpected holiday label');
        if(d.id==='defenders' && !occasion(d).includes('День защитника Отечества'))throw Error('Missing February occasion');
        if(Object.hasOwn(expected,d.id)){
          const photo=art.querySelector('img');
          if(!art.classList.contains('holiday-cover') || photo.getAttribute('src')!==expected[d.id])throw Error(d.id);
          await photo.decode();
          const width=expected[d.id].endsWith(".jpg")?864:960;
          if(photo.naturalWidth!==width || photo.naturalHeight!==width/3 || art.clientHeight<60)throw Error('Missing cover '+d.id);
          festive.add(d.id);
          return;
        }
        if(newYearIssues.has(d.id)){
          const photo=art.querySelector('img');
          if(!art.classList.contains('new-year-cover') || !photo.src.startsWith('data:image/svg+xml;'))throw Error(d.id);
          await photo.decode();
          if(!photo.naturalWidth || art.clientHeight<60)throw Error('Missing festive cover '+d.id);
          return;
        }
        if(coverObjects.has(d.id)){
          const photo=art.querySelector('img');
          if(!photo || !art.classList.contains('museum-cover') || d.visual.question!==null ||
             d.visual.rights!=='CC0' || d.visual.source!=='https://www.metmuseum.org/art/collection/search/'+coverObjects.get(d.id) ||
             photo.src!=='data:image/webp;base64,'+d.visual.data)throw Error('Wrong museum cover: '+d.id);
          await photo.decode();
          if(!photo.naturalWidth || art.clientHeight<60)throw Error('Missing cover: '+d.id);
          seen.add(d.id);
          return;
        }
        const photo=art.querySelector('img');
        if(!photo || !art.classList.contains('panorama'))throw Error(d.id);
        if(!panoramaIds.has(d.id))throw Error('Missing thematic cover: '+d.id);
        const key=panoramaIds.get(d.id);
        const expectedPhoto='cover-'+(basicCovers.has(key)?key:'library')+'.jpg';
        if(!key||(!basicCovers.has(key)&&!remoteCovers[key])||photo.dataset.cover!==remoteCovers[key])throw Error(d.id);
        if(photo.getAttribute('src')!==expectedPhoto)throw Error(d.id);
        await photo.decode();
        if(photo.naturalWidth!==864 || !photo.naturalHeight || art.clientHeight<60)throw Error(d.id);
      }
      await check(app,challenge());
      for(let day=firstDailyDay;day<=lastDailyDay;day++){
        const d=challenge(day);
        app.innerHTML=`<div class="edition-home">${dailyCard(d)}</div>`;
        await check(app,d);
        dailySummary({dailyDay:d.day,score:10,hints:0});
        await check(app,d);
      }
      if(festive.size!==Object.keys(expected).length)throw Error('Incomplete holiday schedule');
      if(seen.size!==coverObjects.size)throw Error('Missing museum cover in calendar');
      return lastDailyDay-firstDailyDay+1;
    });
    for(const [width,height] of [[320,680],[360,960],[410,860],[768,1024],[1280,860],[390,844]]){
      await page.setViewportSize({width,height});
      await page.reload();
      await page.evaluate(async()=>{
        showSetup();
        const classic=document.querySelector('.setup-filters [data-art-epoch=classic]');
        const style=getComputedStyle(classic,'::before');
        const portrait=getComputedStyle(classic,'::after');
        if(CSS.supports('width','1cqh') && (Math.abs(parseFloat(portrait.width)-Math.min(classic.clientWidth,classic.clientHeight))>1 || portrait.width!==portrait.height))throw Error('Clipped portrait');
        if(style.top!=='0px'||style.getPropertyValue('--epoch-y').trim()!=='0%'||!style.backgroundImage.includes('epoch-art.png'))
          throw Error('Classic epoch crop changed');
        const seen=new Set();
        for(let day=firstDailyDay;day<=lastDailyDay;day++){
          const d=challenge(day),html=dailyCover(d);
          const kind=html.includes('holiday-cover')?'holiday':html.includes('museum-cover')?'museum':html.includes('panorama')?'panorama':'other';
          if(seen.has(kind)&&!['polynesia','siberia','sitka','mexicoind','andescampaign','darial','danube','malacca','treatyports','napoleon','peipus','kulikovo', 'ireland', 'grunwald', 'palmares', 'aachen', 'orleans', 'qin', 'kongo', 'quebec', 'impressionists', 'mills', 'pirates', 'university', 'cahokia', 'broadway', 'americas', 'yokohama', 'alexander', 'hoplites', 'london', 'hanse', 'scribe', 'samurai', 'marathas', 'truso', 'decembrists', 'cinema', 'hantomb', 'electricity', 'beethoven', 'jester', 'election', 'chess', 'yorktown', 'excavation', 'picchu', 'phonograph'].includes(panoramaIds.get(d.id))&&!d.id.startsWith('holiday-'))continue;
          seen.add(kind);
          for(const result of [false,true]){
            if(result)dailySummary({dailyDay:d.day,score:10,hints:0});
            else app.innerHTML='<div class="edition-home">'+dailyCard(d)+'</div>';
            const frame=app.querySelector('.issue-illustration'),image=frame.querySelector('img');
            await image.decode();
            const rect=frame.getBoundingClientRect();
            if(rect.left<0||rect.right>innerWidth+1||Math.abs(rect.height-rect.width*213/864)>1||
               getComputedStyle(image).objectFit!=='contain'||Math.abs(image.clientWidth-frame.clientWidth)>1||
               Math.abs(image.clientHeight-frame.clientHeight)>1)throw Error('Frame mismatch '+d.id+' '+innerWidth);
          }
        }
        home();
      });
      const art=page.locator('.issue-illustration');
      assert.equal(await art.locator('img').getAttribute('data-cover'),await page.evaluate(()=>remoteCovers.rail));
      await page.evaluate(()=>{featuredDay=Date.parse('2026-12-21')/dayMs;home()});
      assert.equal(await art.locator('img').getAttribute('data-cover'),await page.evaluate(()=>remoteCovers.hoplites));
    }
    if(process.env.COVER_SCREENSHOT)await page.locator('.issue-card').screenshot({path:process.env.COVER_SCREENSHOT});
    assert.deepEqual(errors,[]);
    console.log('Daily and result covers OK:',count);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
