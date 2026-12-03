const readings=[
  {verse:5,title:'Lắng dịu oán giận',chapter:'Phẩm Song Yếu',text:'Khi một người đáp lại oán giận bằng oán giận, mối oán ấy vẫn tiếp tục. Khi người ấy buông lòng thù hận, oán giận mới có thể lắng xuống. Đó là lẽ từ ngàn xưa.'},
  {verse:183,title:'Vun bồi việc lành',chapter:'Phẩm Phật Đà',text:'Hãy tự ngăn mình làm điều gây hại. Hãy vun bồi những việc lành. Hãy gìn giữ và gạn lọc tâm mình. Đó là lời dạy chung của chư Phật.'}
];
export function sutraDialog(){
  return `<dialog class="game-dialog" id="sutra-dialog" aria-labelledby="sutra-title">
    <header><h2 id="sutra-title">Pháp đường Tịnh Âm</h2><button type="button" class="round-close" id="sutra-close" aria-label="Đóng phòng nghe">×</button></header>
    <label for="sutra-reading">Chọn bài nghe</label><select id="sutra-reading">${readings.map((r,i)=>`<option value="${i}">Kệ ${r.verse} · ${r.title}</option>`).join('')}</select>
    <p id="sutra-source"></p><blockquote id="sutra-text"></blockquote>
    <audio id="sutra-audio" preload="none" playsinline></audio>
    <div class="sutra-player">
      <button id="sutra-play" type="button" aria-controls="sutra-audio">Nghe bài</button>
      <input id="sutra-position" type="range" min="0" max="1" value="0" step=".1" aria-label="Vị trí trong bài nghe" disabled>
      <span id="sutra-time" aria-hidden="true"></span>
      <label for="sutra-volume">Âm lượng</label>
      <input id="sutra-volume" type="range" min="0" max="100" value="85" aria-label="Âm lượng bài nghe">
    </div>
    <small id="sutra-message" role="status"></small>
  </dialog>`;
}
const clock=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');

export class SutraRoom {
  readonly dialog=document.querySelector<HTMLDialogElement>('#sutra-dialog')!;
  private audio=this.dialog.querySelector('audio')!;
  private selection=this.dialog.querySelector('select')!;
  private button=this.dialog.querySelector<HTMLButtonElement>('#sutra-play')!;
  private position=this.dialog.querySelector<HTMLInputElement>('#sutra-position')!;
  private volume=this.dialog.querySelector<HTMLInputElement>('#sutra-volume')!;
  private message=this.dialog.querySelector<HTMLElement>('#sutra-message')!;
  private time=this.dialog.querySelector<HTMLElement>('#sutra-time')!;
  private wantsPlayback=false;
  private chantSpeaking=false;
  private muted=false;
  private generation=0;
  private problem='';

  constructor(){
    this.audio.volume=Number(this.volume.value)/100;
    this.volume.addEventListener('input',()=>{this.audio.volume=Number(this.volume.value)/100;});
    this.position.addEventListener('input',()=>{
      if(Number.isFinite(this.audio.duration))this.audio.currentTime=Number(this.position.value);
    });
    this.button.addEventListener('click',()=>{
      if(this.wantsPlayback){this.stop();return;}
      if(this.muted||!this.dialog.open||document.hidden)return;
      this.problem='';
      if(this.audio.error)this.audio.load();
      if(this.audio.ended)this.audio.currentTime=0;
      this.wantsPlayback=true;
      this.playIfReady();
    });
    this.selection.addEventListener('change',()=>this.select());
    this.dialog.querySelector('#sutra-close')!.addEventListener('click',()=>this.leave());
    this.dialog.addEventListener('close',()=>this.stop());
    this.dialog.addEventListener('cancel',()=>this.stop());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.stop();});
    window.addEventListener('pagehide',()=>this.stop());
    this.audio.addEventListener('ended',()=>{if(this.audio.ended)this.stop();});
    this.audio.addEventListener('pause',()=>{
      if(this.wantsPlayback&&this.audio.paused&&!this.chantSpeaking){this.wantsPlayback=false;this.generation++;this.render();}
    });
    this.audio.addEventListener('error',()=>{
      if(!this.audio.error)return;
      this.problem='Chưa tải được bài đọc. Bấm Nghe bài để thử lại.';
      this.stop();
    });
    for(const event of ['loadedmetadata','timeupdate','durationchange'])
      this.audio.addEventListener(event,()=>this.progress());
    this.select();
  }

  private select(){
    this.problem='';
    this.stop();
    const reading=readings[Number(this.selection.value)]??readings[0];
    this.audio.src=`/audio/phap-cu-${reading.verse}.m4a`;
    this.dialog.querySelector('#sutra-source')!.textContent=`Kinh Pháp Cú · ${reading.chapter} · Diễn ý kệ ${reading.verse}`;
    this.dialog.querySelector('blockquote')!.textContent=reading.text;
    this.progress();
    this.render();
  }
  private playIfReady(){
    this.render();
    if(!this.wantsPlayback||this.chantSpeaking||this.muted||document.hidden||!this.dialog.open)return;
    const generation=++this.generation;
    void this.audio.play().catch(()=>{
      if(generation!==this.generation)return;
      this.problem='Bấm Nghe bài để phát lại âm thanh.';
      this.stop();
    });
  }
  private pauseMedia(){this.generation++;if(!this.audio.paused)this.audio.pause();}
  private stop(){this.wantsPlayback=false;this.pauseMedia();this.render();}
  private render(){
    this.button.disabled=this.muted;
    this.button.textContent=this.wantsPlayback?'Tạm dừng':this.audio.ended?'Nghe lại':this.audio.currentTime>0?'Nghe tiếp':'Nghe bài';
    this.message.textContent=this.muted?'Âm thanh của game đang tắt.':
      this.chantSpeaking&&this.wantsPlayback?'Bài đọc sẽ tiếp tục sau câu niệm.':this.problem;
  }
  private progress(){
    const duration=this.audio.duration,ready=Number.isFinite(duration)&&duration>0;
    this.position.disabled=!ready;
    this.position.max=String(ready?duration:1);
    this.position.value=String(ready?this.audio.currentTime:0);
    this.position.setAttribute('aria-valuetext',clock(this.audio.currentTime||0));
    this.time.textContent=ready?`${clock(this.audio.currentTime)} / ${clock(duration)}`:'';
  }
  setMuted(value:boolean){
    if(value===this.muted)return;
    this.muted=value;
    this.audio.muted=value;
    if(value)this.stop();else this.render();
  }
  setChantSpeaking(value:boolean){
    if(value===this.chantSpeaking)return;
    this.chantSpeaking=value;
    if(value){this.pauseMedia();this.render();}
    else this.playIfReady();
  }
  leave(){
    this.stop();
    if(this.dialog.open)this.dialog.close();
  }
}
