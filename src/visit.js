import {allowAdultAI,ageLabel,guideSections} from './care.js';
// Privacy boundary: only these fields may leave this browser during an AI check.
// Local appointment logistics, changes, and personal questions are never part of that request.
export function outbound(input){
 if(!allowAdultAI(input))throw Error('Adult age required for an AI request.');
 const v={symptoms:input.symptoms.slice(),duration:input.duration,severity:input.severity,language:input.language};
 if(input.share){
  for(const field of ['alias','age','gender','extra','conditions','medications','notes']){
   if(input[field]&&input[field]!=='Prefer not to say')v[field]=input[field];
  }
 }
 return v;
}
export function journalFilter(records,alias,days,now=Date.now()){
 return records.filter(r=>(alias===null||r.input.alias===alias)&&
  (!days||(now-Date.parse(r.date))<=days*86400000)).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
}
export function findMatch(rows,input,model,now=Date.now()){
 if(!model||model==='local')return;
 return rows.find(r=>r.model===model&&Date.parse(r.date)<=now&&now-Date.parse(r.date)<86400000&&
  JSON.stringify(r.input)===JSON.stringify(input));
}
export function isSensitive(value){
 return /sk-[a-zA-Z0-9_-]{12,}|-----BEGIN [^-\n]*PRIVATE KEY-----|gh[pours]_[A-Za-z0-9]{25,}/i.test(value);
}
export function looksIdentifying(value){
 return /[^\s@]+@[^\s@]+\.[^\s@]+|(?:\d[\s().+-]*){9,}/u.test(value);
}
export function formatCalendar(day){
 if(!day)return '';
 return new Date(day+'T12:00:00').toLocaleDateString(undefined,{dateStyle:'medium'});
}

export const sourceName=r=>r.model==='local'?'Private notes · No AI':r.model;
export const dateString=iso=>new Date(iso).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
export const titles={summary:'Visit summary',observations:'What you reported',questions:'Questions for your clinician',preparation:'What to bring',warning_signs:'General safety reminders'};
export function facts(r){
 const f=r.input;
 return [['Name or initials',f.alias],['Age',ageLabel(f)],['Gender',f.gender==='Prefer not to say'?'':f.gender],['Symptoms',f.symptoms.join(', ')],
 ['Other symptoms',f.extra],['Duration',f.duration],['Discomfort',f.severity+' / 10'],['Existing conditions',f.conditions],
 ['Current medications',f.medications],['Extra notes for the doctor',f.notes],['Changes since onset',f.changes],['Planned visit',formatCalendar(f.visit)],['My questions',f.questions],['AI output language',r.model==='local'?'':f.language]].filter(([,v])=>v);
}

export function reportText(r){
 return ['MediGuide AI • Visit preparation',dateString(r.date)+' • '+sourceName(r),
  'For visit planning, not diagnosis. Consult a licensed clinician. Call local emergency services for emergencies.',
  ...facts(r).map(([label,value])=>label+': '+value),
  ...Object.entries(titles).map(([field,label])=>label+'\n'+[r.report[field]].flat().join('\n')),
  r.brief?'Visit brief\n'+r.brief:'',
  ...guideSections(r.input).map(([title,values])=>title+'\n'+[values].flat().join('\n'))].filter(Boolean).join('\n\n');
}
