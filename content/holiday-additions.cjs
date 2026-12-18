'use strict';
const assert=require('node:assert/strict');
const slots={
  '01-25':['medieval-novgorod','postclassic','Европа','День студента'],
  '02-06':['mamluk-cairo','all','Китай','Китайский Новый год'],
  '02-14':['mogul-rulers','all','Мир','День святого Валентина'],
  '03-14':['tang-world','all','Россия','Масленица'],
  '05-02':['attila-huns','all','Мир','Пасха'],
  '05-24':['summer-scrolls','all','Европа','День славянской письменности и культуры'],
  '07-08':['day-2027-07-08','all','Мир','День семьи, любви и верности'],
  '08-22':['day-2027-08-22','all','Мир','День российского флага'],
  '10-05':['day-2027-10-05','all','Мир','День учителя'],
  '12-12':['day-2027-12-12','all','Мир','День Конституции России']
};
function applyHolidays(editions,start){
  const tail=editions.length;
  for(const [key,[old,epoch,region,subtitle]] of Object.entries(slots)){
    const {date,title,questions,reserve,fact,source}=require('./holidays/'+key+'.json');
    assert.equal(date,'2027-'+key);
    const index=(Date.parse(date)-start)/86400000;
    const displaced=editions[index];
    assert.equal(displaced.id,old,date);
    const newDate=new Date(start+editions.length*86400000).toISOString().slice(0,10);
    editions.push({...displaced,date:newDate});
    editions[index]={id:'holiday-'+key,date,title,subtitle,epoch,region,questions,reserve,fact,source};
  }
  assert.equal(editions.length,tail+10);
}
module.exports={slots,applyHolidays};
