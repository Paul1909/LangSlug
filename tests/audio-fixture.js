// Exercise the Web Audio path separately from the media-element fallback.
// Read timing metadata from each real file instead of inventing durations.
module.exports=({root,fs,path,mock,AudioContext,audioNode,sandbox})=>{
  mock.played=[];
  mock.stems=new Map();
  mock.decoded=new Set();
  AudioContext.prototype.decodeAudioData=async function(file){
   const full=path.join(root,file),data=fs.readFileSync(full);
   if(data.toString('ascii',0,4)!=='RIFF' || data.readUInt32LE(4)+8!==data.length)throw Error('bad WAV '+file);
   mock.decoded.add(file);
   return {name:path.basename(file,'.wav'),duration:data.readUInt32LE(40)/data.readUInt32LE(28)};
  };
  AudioContext.prototype.createBufferSource=function(){
   const node=audioNode();
   node.playbackRate={value:1};
   node.start=(at,pos=0)=>{
    if(!node.buffer.name)return;
    if(pos<0||pos>=node.buffer.duration)throw Error('bad playhead '+pos);
    mock.played.push(node.buffer.name);
    if(node.loop)mock.stems.set(node.buffer.name,pos);
   };
   node.stop=()=>{if(node.loop)mock.stems.delete(node.buffer.name)};
   return node;
  };
  sandbox.fetch=async file=>({ok:true,arrayBuffer:async()=>file});
};
