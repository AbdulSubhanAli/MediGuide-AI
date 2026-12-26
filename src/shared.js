export const models = ['gpt-5.4-nano', 'gpt-5.4-mini', 'gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1'];
export const outputLimits = Object.freeze({verify:16,report:640,full:320});
export const langs = ['English','Urdu','Arabic','Hindi','Spanish','French','German'];
export const symptoms = ['Fever','Cough','Runny nose','Sore throat','Shortness of breath','Chest pain','Headache','Fatigue','Nausea or vomiting','Dizziness','Body aches','Loss of taste or smell','Stomach pain','Chills','Skin rash','Joint pain','Ear pain'];
export function urgent(text,severity){
 const t=text.normalize('NFKC').toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ');
 const chest=/chest (pain|pressure|discomfort|tightness)|pain in (my |the )?chest/.test(t);
 const breath=/short(ness)? of breath|breathless|trouble breathing|difficulty breathing/.test(t);
 return (chest && breath) || (severity>=7 && (chest||breath)) || /severe chest pain|crushing chest pain|chest pressure|cannot breathe|can't breathe|unable to breathe|gasping for air|severe difficulty breathing|severe shortness of breath|sudden weakness|signs of stroke|anaphylaxis|سینے میں شدید درد|سانس نہیں آ|ألم شديد في الصدر|لا أستطيع التنفس|सीने में तेज दर्द|सांस नहीं आ|dolor intenso en el pecho|no puedo respirar|douleur thoracique intense|je ne peux pas respirer|starke brustschmerzen|keine luft/.test(t);
}
export class PublicError extends Error{}

// Reuse only the questions, never the entire plan, when drafting a brief.
export function briefContext(report){
 const q=Array.isArray(report?.questions)?report.questions:[];
 return {questions:q.filter(x=>typeof x==='string'&&x.trim()).slice(0,2)};
}
