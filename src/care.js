// Local public-health reading, independent of the language model. No requests,
// user-generated links, drug suggestions, diagnoses or calculated risk scores.
import {urgent} from './shared.js';
const nhs='https://www.nhs.uk/symptoms/';
const resources={
 cold:['CDC · Colds','https://www.cdc.gov/common-cold/treatment/index.html'],
 breath:['NHS · Breathing',nhs+'shortness-of-breath/'],
 chest:['NHS · Chest pain',nhs+'chest-pain/'],
 throat:['NHS · Sore throat',nhs+'sore-throat/'],
 fever:['NHS · Fever',nhs+'fever-in-adults/'],
 baby:['NHS · Child fever','https://www.nhs.uk/conditions/fever-in-children/'],
 childRash:['NHS · Childhood rashes',nhs+'rashes-babies-and-children/'],
 head:['NHS · Headaches',nhs+'headaches/'],
 sick:['NHS · Vomiting',nhs+'diarrhoea-and-vomiting/'],
 dizzy:['NHS · Dizziness',nhs+'dizziness/'],
 belly:['NHS · Stomach pain',nhs+'stomach-ache/'],
 ear:['NHS · Earache',nhs+'earache/'],
 joint:['NHS · Joint pain',nhs+'joint-pain/'],
 itch:['NHS · Itchy skin',nhs+'itchy-skin/'],
 smell:['NHS · Smell changes',nhs+'lost-or-changed-sense-smell/'],
 tired:['NHS · Fatigue',nhs+'tiredness-and-fatigue/']
};
export const patientAgeValid=age=>Number.isInteger(age)&&age>=0&&age<=125;
export const childVisit=f=>patientAgeValid(f.age)&&f.age<18;
export const allowAdultAI=f=>patientAgeValid(f.age)&&f.age>=18&&f.months==null;
export function ageLabel(f){
 if(!patientAgeValid(f.age))return '';
 if(f.age===0)return f.months===0?'Under 1 month':Number.isInteger(f.months)?f.months+' month'+(f.months===1?'':'s'):'Under 1 year';
 return f.age+' year'+(f.age===1?'':'s');
}
export function intakeIssue(f,guardian){
 const name=String(f.alias||'').trim();
 if(!/\p{L}/u.test(name)||name.length>45||/@|https?:\/\/|\d{5,}/iu.test(name))return 'Use a first name, nickname or initials, not contact details.';
 if(!patientAgeValid(f.age))return 'Enter age in whole years, from 0 to 125.';
 if(f.age===0&&(!Number.isInteger(f.months)||f.months<0||f.months>11))return 'Enter completed months, from 0 to 11.';
 if(childVisit(f)&&!guardian)return 'An adult parent or legal guardian must confirm this entry.';
 return '';
}
export function careFor(f){
 const selected=new Set(f.symptoms||[]);
 const has=(...labels)=>labels.some(k=>selected.has(k));
 const all=[[...selected].join(' '),f.extra,f.conditions,f.notes,f.changes,f.questions,f.medications].join(' ').normalize('NFKC').replace(/’/g,"'").toLowerCase().replace(/\s+/g,' ');
 const child=childVisit(f),baby=f.age===0;
 const breath=/short(ness)? of breath|breathless|trouble breathing|difficulty breathing|hard to breathe|struggling to breathe|breathing (difficulty|very fast)|can't catch my breath|سانس لینے میں دشواری|ضيق التنفس|सांस लेने में कठिनाई|falta de aire|essoufflement|atemnot/.test(all);
 const chest=/chest (pain|tightness|discomfort|pressure)|pain in (my |the )?chest|سینے میں درد|ألم في الصدر|सीने में दर्द|dolor de pecho|douleur thoracique|brustschmerz/.test(all);
 const fever=has('Fever')||/\b(fever|high temperature)\b|بخار|حمى|बुखार|fiebre|fièvre|fieber/.test(all);
 const emergency='Call local emergency services now. Do not wait for an AI reply or try to manage this at home.';
 const make=(title,lines,ids,stop=false)=>({title,lines,sources:[...new Set(ids)].map(id=>resources[id]),stop});
 const stop=(title,line,ids)=>make(title,[line],ids,true);
 if(urgent(all,f.severity)||/gasping|breathing (very )?fast|struggling for air|chest (feels |is )?(tight|heavy)|blue lips|lips (are )?(blue|grey)|cannot speak|can't speak|hard to wake|not responding|sudden confusion|swollen tongue|throat closing|vomiting blood|vomit blood|green vomit|sudden severe headache|worst headache|stiff neck|non[- ]blanching|rash (that )?(does not|doesn't) fade|cannot swallow|can't swallow|severe (abdominal|stomach) pain/.test(all)||
    (breath&&(child||chest))||(chest&&has('Dizziness','Nausea or vomiting'))){
  return stop('Possible emergency',emergency,breath?['breath']:chest?['chest']:[]);
 }
 if(breath)return stop('Breathing needs prompt attention','If short of breath now, seek urgent medical help now. If gasping, unable to speak normally, suddenly confused, or your chest feels tight or heavy, call local emergency services immediately. Do not wait for a plan.',['breath']);
 if(chest)return stop('Chest pain needs medical attention','For sudden chest pain that does not go away, spreading pain, sweating, nausea or breathing difficulty, call local emergency services now. Otherwise seek prompt medical advice. Do not wait for a plan.',['chest']);
 if(baby&&fever)return stop('Fever in a baby','Get urgent medical advice now for a baby with a suspected fever, especially under 3 months or at 39°C or above at 3 to 6 months. For breathing difficulty, difficulty waking or a rash that does not fade under pressure, call emergency services now.',['baby']);
 if((fever||has('Chills'))&&has('Skin rash','Joint pain'))return stop('Seek urgent medical advice','Fever or chills with a rash or painful joint needs prompt medical advice. If the rash does not fade under pressure or there is confusion, a stiff neck or difficulty breathing, call emergency services now.',['baby','childRash','joint']);
 if(/(cannot|can't|unable to) keep (any )?(fluid|water|liquid)/.test(all))return stop('Seek urgent medical advice','If fluids will not stay down, seek urgent medical help now.',['sick']);
 if(!selected.size&&!f.extra?.trim())return null;
 if(!patientAgeValid(f.age))return null;
 if(f.severity>=7||has('Stomach pain')){
  return make('When to get help',['Seek prompt medical advice for significant or worsening symptoms. Sudden severe abdominal pain or collapse needs emergency help. Do not wait for an appointment plan.'],has('Stomach pain')?['belly']:[]);
 }
 const tips=[],sources=[];
 const add=(id,text)=>{tips.push(text);sources.push(id)};
 if(baby){
  add('baby','For babies, ask a pediatric clinician about symptoms promptly. Watch feeding, alertness, breathing and wet diapers.');
  if(has('Runny nose'))add('cold','For a blocked nose, plain saline nose drops may help.');
  if(has('Cough'))add('cold','A clean cool-mist humidifier may ease congestion. Do not give honey to babies.');
  if(has('Nausea or vomiting'))add('sick','Continue usual breast or formula feeds. Get urgent advice if feeds will not stay down or diapers are less wet.');
 }else{
  if(has('Cough','Runny nose','Sore throat')){
   add('cold','For mild cold symptoms, rest and sip fluids regularly. A clean cool-mist humidifier may ease congestion.');
   if(has('Runny nose'))add('cold','Plain saline nasal spray or drops may help a stuffy nose.');
   if(has('Cough'))add('cold','Honey can soothe a cough for people aged 1 year or older. Never give it to a baby under 1.');
   if(has('Sore throat'))add('throat','For mild throat discomfort, try cool drinks or soft foods if swallowing normally.');
  }
  if(fever||has('Chills'))add(child?'baby':'fever',child?'Offer regular fluids and check how the child is doing, including overnight. Seek medical advice if fever persists for 5 days or the child is not acting normally.':'Rest, drink water regularly and record your temperature. Seek help if fever worsens or is not improving.');
  if(has('Headache'))add('head','For a mild headache, drink water and take a break from screens. A sudden, extremely painful headache needs emergency help.');
  if(has('Nausea or vomiting'))add('sick','Try small, frequent sips rather than a large drink. Seek urgent advice if fluids will not stay down or urination decreases.');
  if(has('Dizziness'))add('dizzy','Lie down while dizzy, then rise slowly. Do not drive or climb while dizzy.');
  if(has('Ear pain'))add('ear','Try a comfortably warm cloth on the outside of the ear. Do not insert anything into the ear.');
  if(has('Joint pain'))add('joint','Rest the painful joint. A hot, swollen joint needs urgent medical advice.');
  if(has('Skin rash'))add(child?'childRash':'itch',child?'Ask a clinician about a new rash. If a rash does not fade under pressure, get emergency help.':'For mild itching, choose loose cotton clothing and avoid perfumed products. Seek advice for a new rash.');
  if(has('Loss of taste or smell'))add('smell','If smell is reduced, do not rely on it to detect smoke, gas leaks or spoiled food.');
  if(has('Fatigue','Body aches'))add('tired','Keep a regular sleep routine. Ask a clinician about unexplained or persistent fatigue or aches.');
 }
 if(!tips.length)tips.push('There is no specific home-care guide for this entry. Record what changes and ask a clinician for advice.');
 if(has('Cough','Runny nose','Sore throat')&&!baby)
  tips.push('Seek care if symptoms worsen, return after improving, or last over 10 days without improvement. Contact a clinician early if at higher risk of serious illness.');
 tips.push(child?'For breathing difficulty, blue or grey lips or a child who is difficult to wake, call emergency services now.':'Seek medical advice for worsening or concerning symptoms. Call emergency services for severe breathing difficulty or sudden confusion.');
 return make('Home care for mild symptoms',tips,sources);
}
export function guideSections(input){
 const guide=careFor(input);
 if(!guide)return [];
 const labels=guide.sources.map(([title])=>title).join('; ');
 return [[guide.title,guide.lines],...(labels?[['Reference guides',labels]]:[])];
}
export function parentNotes(f){
 if(!childVisit(f))throw Error('Not a child record');
 return {
  summary:'Parent or guardian notes for a child aged '+ageLabel(f)+'. No AI assessment was requested.',
  observations:['Symptoms: '+[...(f.symptoms||[]),f.extra].filter(Boolean).join(', '),'Duration: '+f.duration+' · Discomfort: '+f.severity+' / 10'],
  questions:['What changes should I watch for, and when should I seek care?','What comfort measures are appropriate for this child?'],
  preparation:['Bring a record of changes and a list of medicines to the visit.'],
  warning_signs:['Contact a pediatric clinician for advice. For breathing difficulty or a child who is hard to wake, call emergency services now.']
 };
}
