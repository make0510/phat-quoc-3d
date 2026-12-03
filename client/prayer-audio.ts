export type PrayerKind='brick'|'leaf';
export type ChantVoice='male'|'female';
export type AudioState='ready'|'playing'|'muted'|'loading'|'blocked'|'error';
export class PrayerAudio {
  voice:ChantVoice='male';muted=false;voiceEnabled=true;
  onState:(state:AudioState)=>void=()=>{};
  onPrayer:(count:number,kind:PrayerKind)=>void=()=>{};onHide:()=>void=()=>{};
  private context?:AudioContext;private ready?:Promise<void>;
  private buffers=new Map<ChantVoice,AudioBuffer>();private source?:AudioBufferSourceNode;
  private busy=false;private pending:{kind:PrayerKind;count:number}[]=[];private epoch=0;private timer?:ReturnType<typeof setTimeout>;
  constructor(){try{this.voice=localStorage.getItem('phatquoc.voice')==='female'?'female':'male';this.muted=localStorage.getItem('phatquoc.muted')==='true';this.voiceEnabled=localStorage.getItem('phatquoc.chant')!=='false';}catch{}}
  get audioContext(){return this.context;}
  get speaking(){return !!this.source;}
  setVoiceEnabled(enabled:boolean){this.voiceEnabled=enabled;try{localStorage.setItem('phatquoc.chant',String(enabled));}catch{}if(!enabled)this.stopSource();this.onState(!enabled||this.muted?'muted':'ready');}
  // Called synchronously from a real click. Later server confirmations can then
  // play the cached recording without making any paid API request.
  unlock(){
    this.context??=new AudioContext();
    const resumed=this.context.resume().catch(()=>{this.onState('blocked');});
    if(!this.ready){this.onState('loading');
      this.ready=Promise.all((['male','female'] as const).map(async voice=>{
        const response=await fetch(`/audio/adi-da-phat-${voice}.mp3`);
        if(!response.ok)throw new Error('Audio unavailable');
        this.buffers.set(voice,await this.context!.decodeAudioData(await response.arrayBuffer()));
      })).then(()=>this.onState(this.muted?'muted':'ready')).catch(()=>{this.ready=undefined;this.onState('error');});
    }
    return resumed;
  }
  setVoice(voice:ChantVoice){this.voice=voice;try{localStorage.setItem('phatquoc.voice',voice);}catch{} }
  setMuted(muted:boolean){this.muted=muted;try{localStorage.setItem('phatquoc.muted',String(muted));}catch{}if(muted)this.stopSource();this.onState(muted?'muted':'ready');}
  confirm(kind:PrayerKind='brick',count=1){
    if(document.hidden||!Number.isSafeInteger(count)||count<1)return;
    const tail=this.pending.at(-1);
    if(tail?.kind===kind)tail.count+=count;
    else this.pending.push({kind,count});
    void this.pump();
  }
  private async pump(){
    if(this.busy||!this.pending.length)return;
    this.busy=true;const epoch=this.epoch;
    await this.ready;
    if(epoch!==this.epoch)return;
    const next=this.pending.shift()!;this.onPrayer(next.count,next.kind);
    const duration=this.play();
    this.timer=setTimeout(()=>{this.onHide();this.busy=false;this.onState(this.muted?'muted':'ready');void this.pump();},Math.max(2400,duration+200));
  }
  private play(){
    const buffer=this.buffers.get(this.voice);
    if(this.muted||!this.voiceEnabled)return 2400;
    if(!this.context||this.context.state!=='running'){this.onState('blocked');return 2400;}
    if(!buffer){this.onState('error');return 2400;}
    this.stopSource();const source=this.context.createBufferSource();source.buffer=buffer;
    const gain=this.context.createGain();gain.gain.value=.7;
    source.connect(gain);gain.connect(this.context.destination);
    source.onended=()=>{source.disconnect();gain.disconnect();if(this.source===source)this.source=undefined;if(!this.busy)this.onState(this.muted?'muted':'ready');};
    this.source=source;source.start();this.onState('playing');return buffer.duration*1000;
  }
  async preview(){await this.unlock();await this.ready;if(this.muted)this.setMuted(false);if(!this.voiceEnabled)this.setVoiceEnabled(true);if(this.busy)return;this.play();}
  private stopSource(){try{this.source?.stop();}catch{}this.source=undefined;}
  clear(){this.epoch++;clearTimeout(this.timer);this.pending.length=0;this.busy=false;this.stopSource();this.onHide();}
}
