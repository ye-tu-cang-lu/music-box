(function (root) {
"use strict";
var SCHEMA="novsky.score", VERSION=1;
function num(v,d){var n=Number(v);return Number.isFinite(n)?n:d;}
function pitchFromMidi(midi){
 var semitones=[0,2,4,5,7,9,11], pc=((Math.round(midi)-60)%12+12)%12, octave=Math.floor((Math.round(midi)-60)/12), best=null;
 for(var i=0;i<semitones.length;i++){
  var diff=pc-semitones[i];
  if(diff>6)diff-=12;if(diff<-6)diff+=12;
  if(Math.abs(diff)<=1&&(!best||Math.abs(diff)<Math.abs(best.accidental)))best={degree:i+1,accidental:diff,octave:octave};
 }
 return best||{degree:1,accidental:0,octave:octave};
}
function normalizeNote(note){
 note=note&&typeof note==="object"?note:{};
 var type=["note","rest","hold"].indexOf(note.type)>=0?note.type:"note";
 var degree=note.degree==null?null:Math.max(0,Math.min(7,Math.round(num(note.degree,0))));
 var out={type:type,degree:type==="note"?degree:null,accidental:type==="note"?Math.max(-2,Math.min(2,Math.round(num(note.accidental,0)))):0,octave:type==="note"?Math.max(-5,Math.min(5,Math.round(num(note.octave,0)))):0,durationBeats:Math.max(.0625,Math.min(64,num(note.durationBeats,1))),lyricIndex:note.lyricIndex==null?null:Math.max(0,Math.round(num(note.lyricIndex,0)))};
 if(note.midi!=null&&Number.isFinite(Number(note.midi)))out.midi=Math.round(Number(note.midi));
 if(note.slurToMidi!=null&&Number.isFinite(Number(note.slurToMidi)))out.slurToMidi=Math.round(Number(note.slurToMidi));
 if(note.sourceToken!=null)out.sourceToken=String(note.sourceToken).slice(0,64);
 if(note.tieToNext===true)out.tieToNext=true;
 return out;
}
function create(data){
 data=data&&typeof data==="object"?data:{};
 var out={schema:SCHEMA,version:VERSION,title:String(data.title||"").slice(0,200),bpm:Math.max(20,Math.min(300,num(data.bpm,100))),meter:String(data.meter||"4/4").slice(0,16),key:data.key==null?null:String(data.key).slice(0,24),lyrics:Array.isArray(data.lyrics)?data.lyrics.map(function(x){return String(x==null?"":x);}):[],notes:Array.isArray(data.notes)?data.notes.map(normalizeNote):[]};
 if(data.source&&typeof data.source==="object")out.source={app:String(data.source.app||"").slice(0,64),format:String(data.source.format||"").slice(0,64)};
 return out;
}
function validate(data){
 var errors=[];
 if(!data||typeof data!=="object"||Array.isArray(data))return{valid:false,errors:["Score must be an object."]};
 if(data.schema!==SCHEMA)errors.push("Unsupported score schema.");
 if(data.version!==VERSION)errors.push("Unsupported score version.");
 if(!Array.isArray(data.notes))errors.push("notes must be an array.");
 if(data.lyrics!=null&&!Array.isArray(data.lyrics))errors.push("lyrics must be an array.");
 if(Array.isArray(data.notes))data.notes.forEach(function(n,i){
  if(!n||["note","rest","hold"].indexOf(n.type)<0)errors.push("notes["+i+"].type is invalid.");
  if(n&&n.type==="note"&&!(Number.isInteger(n.degree)&&n.degree>=0&&n.degree<=7)&&!Number.isFinite(Number(n.midi)))errors.push("notes["+i+"] needs a valid degree or MIDI pitch.");
  if(n&&!(Number(n.durationBeats)>0))errors.push("notes["+i+"].durationBeats must be positive.");
 });
 return{valid:errors.length===0,errors:errors};
}
function fromMusicBoxEvents(events,meta){
 meta=meta||{};
 return create({title:meta.title,bpm:meta.bpm,meter:meta.meter,key:meta.key,lyrics:meta.lyrics,source:{app:"music-box",format:"jianpu-events"},notes:(Array.isArray(events)?events:[]).map(function(e){var d=num(e.deg,0);return{type:d===0?"rest":"note",degree:d,accidental:num(e.acc,0),octave:num(e.oct,0),durationBeats:num(e.beats,1),sourceToken:e.raw,midi:e.midi,slurToMidi:e.slurToMidi};})});
}
function toMusicBoxEvents(score){
 var v=validate(score);if(!v.valid)throw new Error(v.errors.join(" "));
 var events=[];
 score.notes.forEach(function(n){
  if(n.type==="hold"){
   if(events.length)events[events.length-1].beats+=n.durationBeats;
   else events.push({deg:0,acc:0,oct:0,beats:n.durationBeats,raw:"",midi:null,slurToMidi:null});
   return;
  }
  var pitch=n.degree==null&&n.midi!=null?pitchFromMidi(n.midi):null;
  events.push({deg:n.type==="note"?(n.degree==null?(pitch?pitch.degree:0):n.degree):0,acc:n.accidental||(pitch?pitch.accidental:0),oct:n.octave||(pitch?pitch.octave:0),beats:n.durationBeats,raw:n.sourceToken||"",midi:n.midi==null?null:n.midi,slurToMidi:n.slurToMidi==null?null:n.slurToMidi});
 });
 return events;
}
function fromPinyinTokens(tokens,meta){
 meta=meta||{};
 return create({title:meta.title,bpm:meta.bpm,meter:meta.meter,key:meta.key,lyrics:meta.lyrics,source:{app:"pinyin-singing-lab",format:"pinyin-tokens"},notes:(Array.isArray(tokens)?tokens:[]).map(function(t){return{type:t.type==="hold"?"hold":t.type==="rest"?"rest":"note",degree:t.degree==null?null:t.degree,midi:t.midi,slurToMidi:t.slurToMidi,durationBeats:num(t.durationBeats,1),sourceToken:t.raw,accidental:0,octave:0};})});
}
function toPinyinTokens(score){
 var v=validate(score);if(!v.valid)throw new Error(v.errors.join(" "));
 return score.notes.map(function(n){return{raw:n.sourceToken||"",type:n.type,midi:n.midi==null?null:n.midi,degree:n.degree,slurToMidi:n.slurToMidi,durationBeats:n.durationBeats};});
}
function serialize(score){var x=create(score),v=validate(x);if(!v.valid)throw new Error(v.errors.join(" "));return JSON.stringify(x,null,2);}
function parse(text){var x=JSON.parse(String(text)),v=validate(x);if(!v.valid)throw new Error(v.errors.join(" "));return create(x);}
root.NovskyScoreFormat={schema:SCHEMA,version:VERSION,create:create,normalize:create,validate:validate,fromMusicBoxEvents:fromMusicBoxEvents,toMusicBoxEvents:toMusicBoxEvents,fromPinyinTokens:fromPinyinTokens,toPinyinTokens:toPinyinTokens,serialize:serialize,parse:parse};
})(typeof window!=="undefined"?window:globalThis);