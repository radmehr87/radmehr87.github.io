(function(){
var day=document.getElementById('day'),t=new Date(Date.now()+12600000).toISOString().slice(0,10);
if(t==='2026-12-24')day.textContent='فردا، جمعه';
if(t==='2026-12-25')day.textContent='امروز، جمعه';
if(/Android/i.test(navigator.userAgent)){
  [].forEach.call(document.querySelectorAll('.map'),function(a){
    var g=a.getAttribute('data-geo');
    a.href='geo:'+g+'?q='+g+'('+encodeURIComponent(a.getAttribute('data-label'))+')';a.removeAttribute('target');
  });
}
var url=location.href.split('#')[0].split('?')[0],msg=document.getElementById('msg');
var text='دعوت‌نامهٔ مراسم مرحوم حاج محرمعلی حسینی‌زاده\nجمعه ۴ دی ۱۴۰۵، ساعت ۱۰ صبح، بهشت سکینه کرج';
function copy(){
  var x=document.createElement('textarea');x.value=text+'\n'+url;x.style.position='fixed';x.style.top='0';x.style.opacity='0';
  document.body.appendChild(x);x.focus();x.select();x.setSelectionRange(0,9999);var ok=false;try{ok=document.execCommand('copy')}catch(e){}
  document.body.removeChild(x);msg.textContent=ok?'متن و لینک دعوت‌نامه کپی شد.':url;
}
document.getElementById('share').addEventListener('click',function(){
  if(navigator.share){navigator.share({title:document.title,text:text,url:url}).catch(function(e){if(e.name!=='AbortError')copy()})}else copy();
});
})();
