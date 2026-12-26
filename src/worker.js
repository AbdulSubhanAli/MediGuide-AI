// Runs only in a dedicated worker, never a ServiceWorker or SharedWorker.
// The successful connection keeps a key in this worker's private closure.
const connection=client();
self.onmessage=async({data})=>{
 const {id,op}=data;
 if(op==='cancel'){connection.cancel();return}
 const send=msg=>self.postMessage({id,connected:connection.connected,...msg});
 try{
  let result;
  if(op==='verify'){
   const request=connection.connect(data.key,data.model);
   data.key='';await request;result=true;
  }else if(op==='report'){
   result=await connection.report(data.input,data.model,()=>send({receiving:true}));
  }else if(op==='brief'){
   result=await connection.full(data.input,data.prior,data.model,text=>send({progress:text}));
  }else throw new Error('Unknown operation');
  send({result,usage:connection.lastUsage});
 }catch(error){
  send({error:error instanceof PublicError?error.message:'The request could not be completed.'});
 }
};
