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
  '12-12':['day-2027-12-12','all','Мир','День Конституции России'],
  // Alternate question and fact illustrations when appending displaced issues.
  '02-09':['communications-century','all','Европа','Жирный вторник'],
  '04-23':['pacific-routes','all','Мир','Всемирный день книги и авторского права'],
  '02-21':['byzantine-neighbours','all','Мир','Международный день родного языка'],
  '05-27':['summer-india-stone','modern','Россия','День города Санкт-Петербурга'],
  '03-27':['earth-life-science','all','Европа','Всемирный день театра'],
  '06-08':['summer-route-59','all','Мир','Всемирный день океанов'],
  '04-18':['empire-of-mali','postclassic','Русь','День воинской славы России'],
  '07-04':['indian-rail-and-rule','modern','Америка','День независимости США'],
  '07-07':['day-2027-07-07','modern','Россия','День воинской славы России'],
  '07-10':['day-2027-07-10','modern','Россия','День воинской славы России'],
  '09-11':['day-2027-09-11','all','Россия','День города Москвы'],
  '07-14':['day-2027-07-14','modern','Франция','Национальный праздник Франции'],
  '09-19':['day-2027-09-19','modern','Карибы','День пиратской речи'],
  '07-20':['day-2027-07-20','all','Мир','Международный день шахмат'],
  '09-21':['day-2027-09-21','postclassic','Русь','День воинской славы России'],
  '07-28':['day-2027-07-28','postclassic','Русь','День Крещения Руси'],
  '09-27':['day-2027-09-27','all','Мир','Всемирный день туризма'],
  '08-09':['day-2027-08-09','modern','Россия','День воинской славы России'],
  '10-01':['day-2027-10-01','all','Мир','Международный день кофе'],
  '09-08':['day-2027-09-08','late','Россия','День воинской славы России'],
  '10-31':['day-2027-10-31','all','Европа','Хэллоуин'],
  '10-04':['day-2027-10-04','all','Мир','Всемирный день животных'],
  '11-02':['day-2027-11-02','all','Мексика','День мёртвых'],
  '10-12':['day-2027-10-12','postclassic','Америка','Годовщина высадки экспедиции Колумба'],
  '12-14':['day-2027-12-14','late','Россия','14 декабря по старому стилю'],
  '11-05':['day-2027-11-05','modern','Англия','Ночь Гая Фокса'],
  '12-24':['day-2027-12-24','modern','Россия','День воинской славы России'],
  '11-25':['day-2027-11-25','modern','Америка','День благодарения в США']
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
  assert.equal(editions.length,tail+Object.keys(slots).length);
}
module.exports={slots,applyHolidays};
