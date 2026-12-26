import {guideSections} from './care.js';
import {facts,sourceName,titles} from './visit.js';

// Standard PDF Helvetica widths, in thousandths of an em (WinAnsi 32–255).
const pdfWidths=[[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,556,278,222,556,333,1000,556,556,333,1000,667,333,1000,278,611,278,278,222,222,333,333,350,556,1000,333,1000,500,333,944,278,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,556,278,278,556,500,1000,556,556,333,1000,667,333,1000,278,611,278,278,278,278,500,500,350,556,1000,333,1000,556,333,944,278,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]];
const pdfBytes=new TextEncoder();
const pdfExtra='€\0‚ƒ„…†‡ˆ‰Š‹Œ\0Ž\0\0‘’“”•–—˜™š›œ\0žŸ';
const pdfCode=c=>{
 const n=c.charCodeAt(0);
 if((n>=32&&n<=126)||(n>=160&&n<=255))return n;
 const i=pdfExtra.indexOf(c);
 return i<0?0:128+i;
};
const pdfLatin=s=>Array.from(s).every(c=>pdfCode(c)>0);
const pdfHex=s=>Array.from(s,c=>pdfCode(c).toString(16).padStart(2,'0')).join('');
function unicodeHex(s){
 let value='feff';
 for(let i=0;i<s.length;i++)value+=s.charCodeAt(i).toString(16).padStart(4,'0');
 return value;
}
const pdfShapeFont='DM, "MG Arabic", "MG Devanagari", Arial, sans-serif';
const pdfPoint=n=>Number(n.toFixed(2));
const pdfHeight=842;
const pdfInk='0.075 0.175 0.19',pdfTeal='0.02 0.38 0.32',pdfMuted='0.26 0.36 0.37';
const pdfRTL=s=>/[\u0590-\u08ff]/u.test(s.match(/\p{Letter}/u)?.[0]||'');
function pdfMeasure(s,size,bold){
 let total=0;
 for(const c of s)total+=pdfWidths[bold?1:0][pdfCode(c)-32];
 return total*size/1000;
}

// PDF 1.4 byte writer. Only hex strings, not user-supplied PDF syntax, enter page commands.
function pdfFile(){
 const objects=[null,null,null];
 function add(object){objects.push(object);return objects.length-1}
 function stream(meta,data){
  return add(new Blob(['<< '+meta+' /Length '+data.byteLength+' >>\nstream\n',data,'\nendstream']));
 }
 const regular=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
 const heavy=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
 const pages=[];
 function page(commands,images){
  const content=stream('',pdfBytes.encode(commands.join('\n')));
  const refs=images.map(id=>'/Im'+id+' '+id+' 0 R').join(' ');
  pages.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 '+regular+' 0 R /F2 '+heavy+' 0 R >> /XObject << '+refs+' >> >> /Contents '+content+' 0 R >>'));
 }
 function image(canvas){
  const url=canvas.toDataURL('image/jpeg',0.96);
  if(!url.startsWith('data:image/jpeg;base64,'))throw Error('Cannot encode line');
  const jpg=Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0));
  return stream('/Type /XObject /Subtype /Image /Width '+canvas.width+' /Height '+canvas.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',jpg);
 }
 function finish(){
  objects[1]='<< /Type /Catalog /Pages 2 0 R >>';
  objects[2]='<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map(id=>id+' 0 R').join(' ')+'] >>';
  const parts=['%PDF-1.4\n%',new Uint8Array([220,221,222,223]),'\n'];
  let offset=new Blob(parts).size;
  const xref=['xref\n0 '+objects.length+'\n','0000000000 65535 f \n'];
  for(let i=1;i<objects.length;i++){
   xref.push(String(offset).padStart(10,'0')+' 00000 n \n');
   const part=new Blob([i+' 0 obj\n',objects[i],'\nendobj\n']);
   offset+=part.size;parts.push(part);
  }
  return new Blob([...parts,...xref,'trailer\n<< /Size '+objects.length+' /Root 1 0 R >>\nstartxref\n'+offset+'\n%%EOF\n'],{type:'application/pdf'});
 }
 return {page,image,finish};
}

// Browser text shaping preserves joined scripts. Only lines outside WinAnsi are
// painted at print resolution. Their original UTF-16 text stays in ActualText.
function pdfPainter(file,createCanvas){
 let canvas,ctx;
 const scale=3;
 function setup(size,direction){
  if(!canvas){
   canvas=createCanvas();ctx=canvas.getContext('2d',{alpha:false});
   if(!ctx)throw Error('Drawing unavailable');
  }
  ctx.font=(size*scale)+'px '+pdfShapeFont;
  ctx.direction=direction;
  ctx.textAlign='left';
  ctx.textBaseline='alphabetic';
 }
 function measure(s,size,bold){
  if(pdfLatin(s))return pdfMeasure(s,size,bold);
  setup(size,pdfRTL(s)?'rtl':'ltr');
  return ctx.measureText(s).width/scale+2;
 }
 function paint(page,text,x,y,size,bold,color,right=false){
  const width=measure(text,size,bold);
  const left=right?x-width:x;
  const at=pdfPoint(left)+' '+pdfPoint(pdfHeight-y);
  if(pdfLatin(text)){
   page.cmd.push('BT /'+(bold?'F2':'F1')+' '+size+' Tf '+color+' rg '+at+' Td <'+pdfHex(text)+'> Tj ET');
   return;
  }
  const dir=pdfRTL(text)?'rtl':'ltr';
  setup(size,dir);
  const m=ctx.measureText(text);
  const ascend=Math.ceil(Math.max(size*scale,(m.actualBoundingBoxAscent||0))+3);
  const below=Math.ceil(Math.max(size*scale*0.32,m.actualBoundingBoxDescent||0)+3);
  // Some shaping engines return a virtual RTL origin, not an ink overhang.
  const pad=8;
  if(!Number.isFinite(m.width)||m.width>1700||ascend+below>200)throw Error('Cannot fit line');
  canvas.width=Math.ceil(m.width+pad*2);
  canvas.height=ascend+below;
  setup(size,dir);
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#132d30';ctx.fillText(text,pad,ascend);
  const id=file.image(canvas);
  page.images.push(id);
  page.cmd.push('/Span << /ActualText <'+unicodeHex(text)+'> >> BDC',
   'q '+pdfPoint(canvas.width/scale)+' 0 0 '+pdfPoint(canvas.height/scale)+' '+pdfPoint(left-pad/scale)+' '+pdfPoint(pdfHeight-y-below/scale)+' cm /Im'+id+' Do Q',
   'q BT /F1 '+size+' Tf 3 Tr '+at+' Td <20> Tj ET Q EMC');
 }
 return {measure,paint};
}

function pdfLines(text,maxWidth,size,measure){
 const lines=[];
 for(const paragraph of text.split(/\r\n?|\n/)){
  const rtl=pdfRTL(paragraph);
  const push=value=>lines.push({value,rtl});
  let current='';
  for(const word of paragraph.trim().split(/\s+/u).filter(Boolean)){
   const next=current?current+' '+word:word;
   if(measure(next,size,false)<=maxWidth){current=next;continue}
   if(current)push(current);
   current='';
   if(measure(word,size,false)<=maxWidth){current=word;continue}
   const pieces=typeof Intl.Segmenter==='function'
    ?new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(word):word;
   for(const piece of pieces){
    const char=piece.segment||piece;
    if(current&&measure(current+char,size,false)>maxWidth){push(current);current=''}
    current+=char;
   }
  }
  if(current)push(current);
 }
 return lines;
}

export function visitPDF(record,createCanvas=()=>document.createElement('canvas')){
 const file=pdfFile(),painter=pdfPainter(file,createCanvas);
 const pages=[];
 const left=40,right=555,limit=765;
 let page,y;
 const text=(value,x,baseline,size=11,bold=false,color=pdfInk,alignRight=false)=>
  painter.paint(page,value,x,baseline,size,bold,color,alignRight);
 const rect=(x,top,w,h,color)=>page.cmd.push(color+' rg '+x+' '+pdfPoint(pdfHeight-top-h)+' '+w+' '+h+' re f');
 const rule=top=>rect(left,top,right-left,0.65,'0.8 0.86 0.84');
 const stamp=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(record.date));
 function start(){
  if(pages.length>=75)throw Error('Report exceeds page limit');
  page={cmd:[],images:[]};pages.push(page);
  rect(40,32,22,22,pdfTeal);
  rect(49,36,4,14,'1 1 1');rect(44,41,14,4,'1 1 1');
  text('MediGuide AI',70,49,15,true,pdfTeal);
  text(stamp,right,48,10,false,pdfMuted,true);
  rule(68);
  if(pages.length===1){
   text('Visit plan',left,103,25,true);
   text(record.model==='local'?'Guardian notes · No AI':'Prepared with '+sourceName(record),right,101,9.5,false,pdfMuted,true);
   y=125;
  }else{
   text('Visit plan  /  continued',left,91,12,true,pdfMuted);
   y=107;
  }
 }
 function need(points){if(y+points>limit)start()}
 function heading(label){
  rect(left,y,3,13,pdfTeal);text(label,left+11,y+11,12.5,true,pdfTeal);y+=21;
 }
 function rows(value,x,width){
  const clean=String(value).normalize('NFC').replace(/[\x00-\x09\x0b\x0c\x0e-\x1f\x7f-\x9f]/g,' ');
  const complex=!pdfLatin(clean.replace(/[\r\n]/g,''));
  const size=complex?12.5:10.8,step=complex?23:15.5;
  return pdfLines(clean,width-3,size,painter.measure).map(line=>({...line,size,step,x,width}));
 }
 function draw(row){
  need(row.step);
  text(row.value,row.rtl?row.x+row.width:row.x,y+(row.step===23?15:11),row.size,false,pdfInk,row.rtl);
  y+=row.step;
 }
 function section(title,items){
  const bullet=Array.isArray(items);
  const groups=(bullet?items:[items]).map(item=>{
   const rtl=pdfRTL(item);
   return rows(item,bullet&&!rtl?54:left,bullet?501:515);
  }).filter(g=>g.length);
  if(!groups.length)return;
  need(21+groups[0][0].step*Math.min(2,groups[0].length));
  heading(title);
  for(const group of groups){
   need(group[0].step*Math.min(2,group.length));
   if(bullet)rect(group[0].rtl?right-5:left+2,y+(group[0].step===23?10:6),3,3,pdfTeal);
   for(const row of group)draw(row);
   y+=2;
  }
  y+=7;
 }
 start();
 for(const [key,title] of Object.entries(titles))section(title,record.report[key]);
 if(record.brief)section('Visit brief',record.brief);
 for(const [label,values] of guideSections(record.input)){
  if(label==='Reference guides'){
   const refs=pdfLines('Sources: '+values,512,9.3,painter.measure);
   need(14*refs.length);
   for(const line of refs){text(line.value,left,y+7,9.3,false,pdfMuted);y+=14}
   y+=4;
  }else section(label,values);
 }
 const details=facts(record);
 if(details.length){
  need(80);heading('Reported details');
  for(const [label,value] of details){
   const group=rows(value,184,371);
   if(!group.length)continue;
   if(y+group[0].step+5>limit){start();heading('Reported details (continued)')}
   text(label,left,y+11,9.9,true,pdfMuted);
   for(const row of group)draw(row);
   y+=3;
  }
 }
 for(const [index,p] of pages.entries()){
  page=p;rule(782);
  text('For visit planning, not diagnosis. Review with a licensed clinician.',left,800,9.3,true,pdfMuted);
  text('In an emergency, call local emergency services immediately.',left,814,9.3,false,pdfMuted);
  text('Page '+(index+1)+' of '+pages.length,right,806,9.5,true,pdfTeal,true);
  file.page(p.cmd,p.images);
 }
 return file.finish();
}
