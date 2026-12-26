// Wire fixtures used only by node --test. The build only reads files in src and assets.
export function planStream(value,usage){
 const text=JSON.stringify(value),mid=Math.floor(text.length/2);
 const packets=[text.slice(0,mid),text.slice(mid)].map((content,i)=>({
  choices:[{delta:{content},finish_reason:i?'stop':null}]
 }));
 if(usage)packets.push({choices:[],usage});
 const bytes=packets.map(chunk=>'data: '+JSON.stringify(chunk)+'\n\n').join('')+'data: [DONE]\n\n';
 return new Response(bytes,{headers:{'Content-Type':'text/event-stream'}});
}
