import {grassContact} from '../shared/vehicles.js';
import './style.css';
import './explore.css';
import './transport.css';
import { meritBalance } from '../shared/merit.js';
import { BANYAN_TREE } from '../shared/banyan.js';
import { DASH_COOLDOWN_MS } from '../shared/dash.js';
import { groveBlocksWalker } from '../shared/banyan.js';
import { isOverviewKey } from './render/overview-input.js';
import './grove.css';
import { grovePanel, GroveActivity } from './grove-activity.js';
import { RideControls, vehiclePanel } from './vehicle-controls.js';
import { RideAudio } from './ride-audio.js';
import { nearAreaGate } from '../shared/area-gate.js';
import { nearbyPlayRide } from '../shared/play-rides.js';
import { PlayGardenActivity } from './play-garden.js';
import { insideMeditationGarden, CAMPUS_VIEWS } from '../shared/campus.js';
import { INSTRUMENTS, nearbyTempleInstrument } from '../shared/temple-interior.js';
import { vehicleSeat, vehicleBlocksBody } from '../shared/vehicles.js';
import { buildLibrary, libraryDialog, overviewBar } from './build-library.js';
import { SutraRoom, sutraDialog } from './sutra-room.js';
import { TOOLS, readTool, type ToolId } from '../shared/tools.js';
import * as THREE from 'three';
import { ORIGINAL_CAMPUS, type Publication } from '../shared/publication.js';
import { GameScene } from './render/scene.js';
import { Network } from './network.js';
import { BUILD_REACH, MATERIAL_NAMES, SPAWN, key, raycast, type Vec3 } from '../shared/world.js';
import { placementError } from '../shared/building.js';
import { PROJECTS, insideReadingPorch, insideSutraHall, type ProjectId } from '../shared/architecture.js';
import { EYE_HEIGHT, idleInput, type Body } from '../shared/physics.js';
import { LocalMotion, PoseTrack, TravelAxis } from './movement.js';
import { ERRORS, type Station } from '../shared/protocol.js';
import { PIECES, PIECE_MAP, WORKSHOP, UNIT, pieceSize, fineRay, attachPiece, type Piece, type PieceRequest, type PieceEvent } from '../shared/workshop.js';
import { kitPanel, dimensions } from './workshop-ui.js';
import { PrayerAudio } from './prayer-audio.js';
import { assistPanel } from './assist-ui.js';
import type { AutoStatus } from '../shared/auto-build.js';
import { AssistCamera } from './render/assist-camera.js';
import { BuilderAction, type WorkSite } from './construction.js';
import { GameSfx } from './game-sfx.js';
import {Wardrobe,wardrobeDialog} from './wardrobe.js';
import {ReactionMotion,ReactionTiming} from './character-reactions.js';
import type {FaceExpression} from './render/facial-expressions.js';
import { settingsPanel, bindControlPreferences } from './settings-ui.js';
import { touchPanel } from './touch-ui.js';
import { TouchControls } from './touch-controls.js';
import { readPerspective, type Perspective } from './render/player-view.js';

const brandIcon='<img src="/phat-quoc-icon.png?v=5" alt="" width="40" height="40">';
const portraitButton='<button class="portrait-shortcut" type="button" data-character-open aria-label="Nhìn mặt nhân vật" title="Nhìn mặt nhân vật (N)" aria-keyshortcuts="N"><img src="/models/sample-avatar.svg" width="46" height="46" alt=""></button>';
document.querySelector<HTMLDivElement>('#app')!.innerHTML=`
  <div id="world">
    ${vehiclePanel()}
    <button id="dash-action" type="button" hidden aria-keyshortcuts="Q" title="Tốc biến · 1 âm đức mỗi lần (Q)"><b aria-hidden="true">»</b> <span>Tốc biến</span><kbd>Q</kbd><small id="merit-available">0 âm đức</small></button>
    ${grovePanel()}
    <button id="area-gate" type="button" aria-keyshortcuts="F" hidden></button>
    <button id="park-action" type="button" aria-keyshortcuts="F" hidden></button>
    <button id="ring-instrument" type="button" aria-keyshortcuts="G" hidden></button>
    <div id="reels-actions" aria-label="Thao tác khi chơi ngang" hidden>
      ${portraitButton}
      <button id="reels-camera" type="button" title="Đổi góc nhìn nhân vật" aria-label="Đổi góc nhìn nhân vật">Góc nhìn</button>
      <div id="reels-kit" hidden>
        <select id="reels-piece" aria-label="Chọn cấu kiện">${PIECES.map(piece=>`<option value="${piece.id}">${piece.name}</option>`).join('')}</select>
        <button id="reels-rotate" type="button" title="Xoay cấu kiện 90 độ">Xoay</button>
        <button id="reels-remove" type="button" aria-pressed="false" title="Đặt hoặc gỡ cấu kiện">Gỡ</button>
      </div>
    </div>
  </div><div class="vignette"></div>
  ${touchPanel()}
  <aside id="reels-controls" aria-label="Điều khiển ngoài khung quay" hidden>
    <button id="reels-exit" type="button" aria-keyshortcuts="P" title="Thoát Reels (P)"><span aria-hidden="true">←</span> Thoát Reels <kbd>P</kbd></button>
    <button id="reels-hud-toggle" type="button" aria-controls="touch-controls reels-actions" aria-pressed="true">Ẩn nút</button>
    <button id="reels-overview" type="button" aria-keyshortcuts="V" hidden>Toàn cảnh</button>
    <button data-library="projects" aria-haspopup="dialog">Danh mục</button>
    <button id="reels-listen" hidden>Nghe kinh</button>
    <div id="reels-play"></div>
    <small id="reels-status" role="status"></small>
  </aside>
  <header class="topbar">
    <a class="brand" href="/" aria-label="Phật Quốc 3D">${brandIcon}<span>Phật Quốc <b>3D</b><small>MỖI VIÊN GẠCH, MỘT TẤM LÒNG</small></span></a>
    <div class="world-label"><span class="sun-symbol">☼</span><div>Chùa An Lạc<small><span id="area-label">THAM QUAN</span></small></div></div>
    <div class="top-actions">${portraitButton}<span class="status-pill" id="connection"><i></i> Sẵn sàng khám phá</span>
      <button class="settings-button reels-button" id="reels-toggle" type="button" aria-pressed="false" aria-keyshortcuts="P" aria-controls="world" title="Bật khung quay ngang (P)"><span class="reels-icon" aria-hidden="true"></span> Reels 16:9</button>
      <button class="settings-button" id="settings-button" aria-expanded="false" aria-controls="settings">⚙ Cài đặt</button><button class="round-button" id="help-button" aria-label="Hướng dẫn điều khiển">?</button></div>
  </header>
  <main>
    <section id="welcome" class="welcome panel">
      <span class="eyebrow"><span></span> MỘT NƠI ĐỂ CÙNG NHAU</span>
      <h1>Mời bạn ghé<br><em>chùa An Lạc.</em></h1>
      <p class="intro">Vào chánh điện, nghe kinh hoặc ghé Sân đa công quả để quét lá. Chọn Đi chơi để tới từng nơi.</p>
      <div class="welcome-divider"></div>
      <div class="chapter"><span class="chapter-number" id="chapter-number">01</span><div><small>BỘ KIẾN TRÚC CHÙA VIỆT</small><h2 class="project-title">Chánh điện An Lạc</h2><p id="project-description">Ba tầng mái cong · Bệ đá · Cửa gỗ</p></div></div>
      <label class="name-label" for="player-name">Bạn muốn được gọi là gì?</label>
      <input id="player-name" maxlength="24" autocomplete="nickname" placeholder="Tên của bạn" value="Thiện Tâm" />
      <button id="join" class="primary-button"><span>Vào Tham Quan</span><span aria-hidden="true">↗</span></button>
      <p id="join-message" class="quiet" role="status">Không cần tài khoản. Một tấm lòng là đủ.</p>
      <div class="welcome-bottom"><label class="welcome-controls"><input type="checkbox" id="welcome-touch"> Nút trên màn hình</label><span>✧ &nbsp; Thế giới được lưu lại</span></div>
    </section>
    <aside class="project-card panel" id="project-card">
      <div class="card-heading"><span class="eyebrow">CÙNG NHAU DỰNG XÂY</span><span class="tiny-tag">ĐANG XÂY</span></div>
      <h2 class="project-title">Chánh điện An Lạc</h2><p class="subtle">Từng cấu kiện nhỏ, một công trình chung.</p>
      <div class="progress-title"><span id="progress-label">Tiến độ công trình</span><strong id="progress-percent">—</strong></div>
      <div class="progress-track"><div id="progress-fill"></div></div>
      <div class="progress-detail"><span><b id="built-count">—</b> / <span id="total-count">—</span> khối</span><span id="save-status">Bản thiết kế</span></div>
      <div class="personal-score"><span class="score-icon">✧</span><div><span>Gạch bạn đã góp</span><p><strong id="score">0</strong> <span>viên gạch</span></p></div><span class="score-sprig">❧</span></div>
      <div class="next-step"><span class="step-dot"></span><p><b>Mỗi viên gạch, một tấm lòng</b><span>Đến gần khối trong suốt và nhấp chuột để xây.</span></p></div>
    </aside>
    ${buildLibrary()}${overviewBar()}
    <div class="scene-caption" id="scene-caption"><span>CHÙA AN LẠC · ${ORIGINAL_CAMPUS.size} CÔNG TRÌNH</span><p>Nét Việt, qua từng mái ngói.</p></div>
    <button class="view-toggle" id="view-toggle">◈ <span>Ngắm toàn cảnh</span><kbd>V</kbd></button>
    <section class="community panel" id="community"><div class="community-top"><span class="eyebrow">BẠN ĐỒNG HÀNH</span><span id="online-count">0</span></div><div id="players-list"><span class="subtle">Chờ bạn bước vào chùa</span></div></section>
    <div id="crosshair" aria-hidden="true"><span></span></div>
    <div id="target-hint"></div>
    <div id="prayer" role="status" aria-hidden="true"><span class="prayer-lotus" aria-hidden="true">❧</span><p>Nam Mô A Di Đà Phật</p><span id="prayer-detail"></span></div>
    <div id="toast" role="status"></div>
    <section id="pause" class="pause panel" hidden><span class="eyebrow">MỘT KHOẢNG LẶNG</span><h2 id="pause-title">Chùa vẫn chờ bạn</h2><p id="pause-text">Tiến độ đã được lưu. Tiếp tục góp những viên gạch an lành.</p><button class="primary-button" id="resume">Tiếp tục khám phá <span>↗</span></button></section>
    <section id="help" class="help panel" hidden><div class="card-heading"><h2>Đi chùa và xây cùng nhau</h2><button id="close-help" class="round-button" aria-label="Đóng hướng dẫn">×</button></div><p>Khu Tham Quan có sẵn các công trình và trò chơi. Chọn <b>Công Trình</b> khi muốn góp gạch. Mặc định bạn thấy toàn thân nhân vật khi đi và xây. Trong <b>Cài đặt → Góc nhìn thứ nhất</b>, bạn nhìn qua mắt và thấy hai tay làm việc. Tiến sát vật cản thấp rồi bấm <b>Space</b> hoặc <b>Nhảy / Leo</b> để trèo. <b>V</b> chỉ đổi toàn cảnh/chơi. Bấm <b>Tự Động</b> một lần để nhân vật tự đi và xây liên tục cho công trình đang chọn. Bấm <b>Dừng lại</b> bất cứ lúc nào, hoặc chọn <b>Tự tay xây</b> để điều khiển nhân vật. Nút Âm thanh cho chọn giọng nam/nữ và nghe thử.</p><dl><dt>Cần trái</dt><dd>Kéo nhẹ để đi chậm, đẩy xa để đi nhanh.</dd><dt>Vuốt bên phải</dt><dd>Xoay nhìn. Chạm Nhảy hoặc Xây trong khi di chuyển.</dd><dt>Q</dt><dd>Tốc biến về phía trước khi đứng trên đất. Hồi sau 3 giây.</dd><dt>Shift / F</dt><dd>Giữ Shift để chạy. F để lên hoặc xuống xe. Khi lái, dùng WASD và Space để phanh.</dd><dt>Quét lá đa</dt><dd>Đi chơi → Sân đa công quả. F lấy chổi. Quay về lá đã rụng rồi nhấp chuột hoặc bấm J để quét. Tới xọt tre và bấm F để đổ lá. R trả dụng cụ ở giá.</dd><dt>M / T</dt><dd>Chọn công trình / dụng cụ</dd><dt>Ngắm toàn cảnh</dt><dd>Kéo chuột hoặc dùng phím mũi tên để xoay. Cuộn, chụm hai ngón hoặc nhấn + / − để lại gần hay lùi xa. Giữ Shift và kéo để dời tâm ngắm. Giữ F để hạ máy quay, R để nâng. Trên Mac, giữ Option và cuộn để đổi độ cao. Nhấp đúp vào thân hoặc bánh xe để ngắm gần.</dd><dt>W A S D</dt><dd>Đi lại trong sân chùa</dd><dt>Chuột / ↑↓←→</dt><dd>Xoay góc nhìn</dd><dt>Space</dt><dd>Nhảy lên bậc / giàn giáo</dd><dt>Nhấp trái</dt><dd>Đặt gạch vào ô đang ngắm</dd><dt>B</dt><dd>Ẩn / hiện bản thiết kế</dd><dt>V</dt><dd>Đổi giữa toàn cảnh và xây dựng</dd><dt>E / R / X</dt><dd>Xưởng: bộ khối / xoay / gỡ của mình</dd><dt>1–6</dt><dd>Chọn nhanh cấu kiện trong xưởng</dd><dt>Esc</dt><dd>Thả chuột, nghỉ một chút</dd></dl><p>Khối viền vàng có thể xây. Vật liệu tự chọn theo bản thiết kế. Chọn công trình ở thanh phía trên. Mỗi công trình có cầu thang giàn giáo bên cạnh; dùng Space để lên mái. Tháp chuông bên trái, lầu sen bên phải và tam quan phía sau điểm bắt đầu.</p><p class="subtle">Nếu trình duyệt không khóa chuột, giữ chuột phải để nhìn quanh. Mở thêm trình duyệt hoặc cửa sổ ẩn danh để cùng chơi.</p></section>
    ${kitPanel()}${assistPanel()}${settingsPanel()}
  </main>
  <footer class="bottom-bar"><div class="place-label"><span class="location-icon">⌖</span><span>SÂN CHÙA AN LẠC<small id="place-detail">${ORIGINAL_CAMPUS.size} công trình · Nhiều tấm lòng</small></span></div><div class="toolbelt" id="toolbelt"><div class="tool active"><span class="brick-icon"></span><div><small>VẬT LIỆU TỰ ĐỘNG</small><b id="material-name">Theo bản thiết kế</b></div><kbd>↖</kbd></div><button class="tool" id="blueprint-toggle"><span class="blueprint-icon">▧</span><div><small>BẢN THIẾT KẾ</small><b id="blueprint-state">Đang hiển thị</b></div><kbd>B</kbd></button></div><button class="controls-hint" id="controls-hint"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>di chuyển</span><kbd>?</kbd></button></footer>
  ${libraryDialog()}${sutraDialog()}${wardrobeDialog()}
`;
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id)! as T;
document.body.classList.add('visit-area');
let area:'visit'|'build'='visit',switchingArea=false;
let scene:GameScene;
try {scene=new GameScene(el('world'));}
catch {el('join-message').textContent='Trình duyệt chưa bật WebGL. Hãy dùng Chrome/Edge và bật tăng tốc đồ họa.';el<HTMLButtonElement>('join').disabled=true;throw new Error('WebGL unavailable');}
const network=new Network();
const chant=new PrayerAudio(),sfx=new GameSfx(chant);
scene.playerView.hands.setOutfit(network.selectedOutfit);
const wardrobe=new Wardrobe(network.selectedOutfit,id=>{
  network.setOutfit(id);scene.playerView.hands.setOutfit(id);
},expression=>{void chant.unlock().then(()=>{if(wardrobe.dialog.open)sfx.reaction(expression);});});
const library=el<HTMLDialogElement>('build-library');
const sutra=new SutraRoom();
const overviewControls=el('overview-controls');
let resumeFromDialog=false;
let visiting:Station|undefined;
let outing:keyof typeof CAMPUS_VIEWS|'banyan-grove'|undefined;
let playingRideId='',availablePlayRide='',lastParkAction=-Infinity;
let ridingId='',rideLook=0,rideTilt=0,sprintToggle=false;
let awaitingArrival=false;
const modalOpen=()=>library.open||sutra.dialog.open||wardrobe.dialog.open;
const body:Body={...SPAWN,vy:0,grounded:false};
const motion=new LocalMotion(body),tracks=new Map<string,PoseTrack>();
const keys=new Set<string>();let yaw=0,pitch=-.12,running=false,loaded=false,joined=false,lockedBefore=false,drag=false;
let revision=-1,built=0,seeded=scene.world.fixed.size,total=scene.world.design.size,score=0,seq=0;
let target:Vec3|null=null,canBuild=false,acc=0,uiAcc=0,panorama=true;
let selectedProject:ProjectId='main-hall';
let workshopMode=false,catalogOpen=false,selectedPiece='brick',rotation=0,removeMode=false;
let pieceTarget:Omit<PieceRequest,'requestId'>|null=null,removeTarget:Piece|null=null;
let keyboardJumpUntil = 0;
let toastTimer:ReturnType<typeof setTimeout>;
let autoActive=false,autoPending=false,autoWatching=false;
let autoRequested=false,stoppingAssist=false,assistTarget:Vec3|undefined,autoPhase:AutoStatus['phase']='idle';
const assistCamera = new AssistCamera();
const rideAudio=new RideAudio(chant,sfx);
function canWorkInGrove(){
  return running&&area==='visit'&&!ridingId&&!playingRideId&&!modalOpen()&&!settingsOpen&&!catalogOpen&&el('help').hidden&&el('audio-popover').hidden;
}
const grove=new GroveActivity(action=>{
  if(!network.connected||!canWorkInGrove())return;
  void chant.unlock();
  network.room?.send('grove-action',action);
  scene.renderer.domElement.focus({preventScroll:true});
});
const parkButton=el<HTMLButtonElement>('park-action');
function playAtPark(){
  if(!running||parkButton.hidden||performance.now()-lastParkAction<350)return;
  lastParkAction=performance.now();
  if(playingRideId)network.room?.send('play-exit');
  else if(availablePlayRide)network.room?.send('play-board',{id:availablePlayRide});
}
parkButton.addEventListener('click',playAtPark);
const rideControls=new RideControls(id=>{if(running)network.room?.send('vehicle-board',{id});},()=>network.room?.send('vehicle-exit'));
el('touch-sprint').addEventListener('click',()=>{
  sprintToggle=!sprintToggle;el('touch-sprint').setAttribute('aria-pressed',String(sprintToggle));
  scene.renderer.domElement.focus({preventScroll:true});
});
const builders = new Map<string, BuilderAction>();
const reactions=new Map<string,{timing:ReactionTiming;motion:ReactionMotion}>();
function actorReaction(id:string){
  let state=reactions.get(id);
  if(!state){state={timing:new ReactionTiming(),motion:new ReactionMotion()};reactions.set(id,state);}
  return state;
}
function react(id:string|undefined,expression:FaceExpression){
  if(!id||document.hidden||modalOpen())return;
  const avatar=scene.avatars.get(id);
  if(!avatar||!actorReaction(id).timing.accept(expression,performance.now()))return;
  avatar.rig.react(expression);
  const own=id===network.room?.sessionId;
  const dx=avatar.target.x-body.x,dz=avatar.target.z-body.z;
  const range=own?0:Math.hypot(dx,avatar.target.y-body.y,dz);
  if(range<12)sfx.reaction(expression,own?1:.58*(1-range/12),own?0:(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(1,range));
}
function reactOwner(playerId:string,expression:FaceExpression){
  network.room?.state.players?.forEach((p,id)=>{if(p.playerId===playerId)react(id,expression);});
}
function builder(session: string) {
  let action = builders.get(session);
  if (!action) { action = new BuilderAction(); builders.set(session, action); }
  return action;
}
function blockSite(block: Vec3, material: number): WorkSite & {target:Vec3} {
  return {material, target:{x:block.x+.5, y:block.y+.5, z:block.z+.5}};
}
function pieceSite(piece: Omit<PieceRequest,'requestId'>): WorkSite & {target:Vec3} {
  const size = pieceSize(piece.piece,piece.rotation);
  return {material:PIECE_MAP.get(piece.piece)!.material, target:{
    x:(piece.x+size.x*.5)*UNIT, y:(piece.y+size.y*.5)*UNIT, z:(piece.z+size.z*.5)*UNIT
  }};
}
let settingsOpen=false,resumeAfterSettings=false;
let manualTouchJoin = false;
let reelsHUD = true;
let connecting: Promise<void> | undefined;
const travel = new TravelAxis();
const touchHUD = el('touch-controls');
const touch = new TouchControls({
  canvas: scene.renderer.domElement, stick: el('touch-stick'), knob: el('touch-knob'),
  jump: el('touch-jump'), build: el('touch-build')
}, {
  enabled: canUseTouchControls,
  mouseDragsCanvas: () => !scene.reels,
  canvasTap: () => {if(canWorkInGrove())grove.interact('sweep');},
  takeControl: () => { if (scene.reels && autoWatching) enter(); },
  look: (dx, dy) => turnCamera(dx, dy, .0042),
  build: buildAtAim
});
function clearControls() {
  keys.clear();
  keyboardJumpUntil = 0;
  travel.reset();
  touch.reset();
  drag = false;
}
const preferences = bindControlPreferences(() => {
  clearControls();
  if (document.pointerLockElement) { lockedBefore = false; document.exitPointerLock?.(); }
});
function canUseTouchControls(): boolean {
  const playable = scene.reels ? reelsHUD && (running || autoWatching) : preferences.touchLayout && running;
  return playable && !modalOpen() && !settingsOpen && !catalogOpen &&
    el('help').hidden && el('audio-popover').hidden;
}
function refreshTouchHUD() {
  const visible = canUseTouchControls();
  if (touchHUD.hidden === visible) {
    touchHUD.hidden = !visible;
    if (!visible) touch.reset();
  }
}
function turnCamera(dx: number, dy: number, scale: number) {
  const speed = scale * preferences.sensitivity;
  if(ridingId){rideLook=THREE.MathUtils.clamp(rideLook-dx*speed,-Math.PI,Math.PI);rideTilt=THREE.MathUtils.clamp(rideTilt-dy*speed,-.65,.6);return;}
  yaw = THREE.MathUtils.euclideanModulo(yaw - dx * speed + Math.PI, 2 * Math.PI) - Math.PI;
  pitch = THREE.MathUtils.clamp(pitch - dy * speed, -1.5, 1.5);
}
el('touch-pause').addEventListener('click', () => {
  if (!canUseTouchControls()) return;
  if(autoWatching){stopAutoView();panorama=false;document.body.classList.remove('panorama');}
  pause();
});
let perspective:Perspective='third';
try{perspective=readPerspective(localStorage.getItem('phatquoc.perspective'));}catch{}
scene.playerView.setPerspective(perspective);
const reelsControls = el('reels-controls');
const reelsPlay = el('reels-play');
const joinButton = el<HTMLButtonElement>('join');
const autoButton = el<HTMLButtonElement>('auto-build');
const reelsActions=el('reels-actions');
const reelsHudButton=el<HTMLButtonElement>('reels-hud-toggle');
const reelsOverview=el<HTMLButtonElement>('reels-overview');
reelsOverview.addEventListener('click',toggleView);
let focusBeforeReels: HTMLElement | null = null;
function showReelsControls(show:boolean){
  reelsHUD=show;
  document.body.classList.toggle('reels-clean',scene.reels&&!show);
  reelsActions.hidden=!scene.reels||!show;
  reelsHudButton.textContent=show?'Ẩn nút':'Hiện nút';
  reelsHudButton.setAttribute('aria-pressed',String(show));
  if(show&&scene.reels&&document.pointerLockElement){lockedBefore=false;document.exitPointerLock?.();}
  clearControls();
  refreshTouchHUD();
}
reelsHudButton.addEventListener('click',()=>showReelsControls(!reelsHUD));
function refreshReelsPlay() {
  const hide = running || autoActive || autoPending;
  if (reelsPlay.hidden !== hide) reelsPlay.hidden = hide;
  const showOverview=running&&!panorama&&!autoActive;
  if(reelsOverview.hidden===showOverview)reelsOverview.hidden=!showOverview;
}
function setReels(active: boolean) {
  if (scene.reels === active) return;
  clearControls();
  if (active) focusBeforeReels = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  document.body.classList.toggle('reels-mode', active);
  reelsControls.hidden = !active;
  el('reels-toggle').setAttribute('aria-pressed', String(active));
  el('reels-status').textContent = active && autoActive ? el('auto-description').textContent : '';
  // Move the original controls with their existing listeners, busy state and current run.
  if (active) {
    if(settingsOpen){resumeAfterSettings=false;setSettings(false);}
    if(catalogOpen){catalogOpen=false;el('kit').hidden=true;document.body.classList.remove('kit-open');}
    audioMenu(false);el('help').hidden=true;
    reelsPlay.append(joinButton);
    reelsControls.append(overviewControls);
    reelsActions.prepend(autoButton,el('sound-toggle'));
    el('world').append(touchHUD);
    el('reels-kit').hidden=!workshopMode;
    el<HTMLSelectElement>('reels-piece').value=selectedPiece;
    refreshReelsPlay();
  } else {
    el('join-message').before(joinButton);
    el('audio-menu').before(autoButton,el('sound-toggle'));
    reelsControls.before(touchHUD);
    document.querySelector('.site-toolbar')!.after(overviewControls);
  }
  scene.setReels(active);
  showReelsControls(true);
  const focus = active || running ? scene.renderer.domElement : focusBeforeReels;
  if (focus && focus !== document.body && focus.getClientRects().length) focus.focus({ preventScroll: true });
  else el('reels-toggle').focus({ preventScroll: true });
}
el('reels-toggle').addEventListener('click', () => setReels(true));
el('reels-exit').addEventListener('click', () => setReels(false));
function closeSettingsForReelsPlay() {
  if (scene.reels && settingsOpen) {
    resumeAfterSettings = false;
    setSettings(false);
  }
}
function perspectiveButtons(){
  for(const value of ['third','first'] as const)el(`camera-${value}`).setAttribute('aria-pressed',String(value===perspective));
  el('reels-camera').setAttribute('aria-pressed',String(perspective==='first'));
  el('reels-camera').title=perspective==='first'?'Chuyển sang thấy nhân vật':'Chuyển sang góc nhìn thứ nhất';
  el('camera-description').textContent=perspective==='third'?'Camera theo sau để thấy nhân vật di chuyển và xây chùa.':'Bạn nhìn qua mắt nhân vật; hai tay chuyển động khi đi và làm việc.';
}
perspectiveButtons();
function setSettings(open:boolean){
  settingsOpen=open;el('settings').hidden=!open;el('settings-button').setAttribute('aria-expanded',String(open));
  if(open){resumeAfterSettings=running;running=false;clearControls();lockedBefore=false;document.exitPointerLock?.();el('pause').hidden=true;audioMenu(false);}
  else {if(resumeAfterSettings&&!panorama&&!catalogOpen)enter();resumeAfterSettings=false;}
}
el('settings-button').addEventListener('click',()=>setSettings(!settingsOpen));
el('settings-close').addEventListener('click',()=>setSettings(false));el('settings-done').addEventListener('click',()=>setSettings(false));
function choosePerspective(value:Perspective){
  perspective=value;scene.playerView.setPerspective(value);perspectiveButtons();
  try{localStorage.setItem('phatquoc.perspective',value);}catch{}
}
for(const value of ['third','first'] as const)el(`camera-${value}`).addEventListener('click',()=>choosePerspective(value));
el('reels-camera').addEventListener('click',()=>choosePerspective(perspective==='first'?'third':'first'));
// A pointer press operates the HUD once. The next Space belongs to the driver.
for (const control of [el('reels-camera'), el('ride-action'), parkButton]) {
  control.addEventListener('click', event => {
    if (running && event.detail > 0) scene.renderer.domElement.focus({ preventScroll: true });
  });
}
const celebrated=new Set<ProjectId>();
try{el<HTMLInputElement>('player-name').value=localStorage.getItem('phatquoc.name')||'Thiện Tâm';}catch{}
const notify=(text:string)=>{if(scene.reels)el('reels-status').textContent=text;el('toast').textContent=text;el('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el('toast').classList.remove('visible'),3500);};
const playGarden=new PlayGardenActivity(notify);
const dashButton=el<HTMLButtonElement>('dash-action');
const dashLabel=dashButton.querySelector('span')!;
const meritBadge=el('merit-available'),walletSummary=el('wallet-summary');
let shownRecitations=-1,shownSpent=-1;
let dashReadyAt=0,dashPendingUntil=0;
function canDash(){
  return running&&network.connected&&!panorama&&!autoActive&&!ridingId&&!playingRideId&&!modalOpen()&&!settingsOpen&&!catalogOpen&&el('help').hidden;
}
function requestDash(){
  const now=performance.now();
  if(!canDash()||now<Math.max(dashReadyAt,dashPendingUntil))return;
  dashPendingUntil=now+1500;
  network.room?.send('dash',{yaw,requestId:placementId()});
}
dashButton.addEventListener('click',()=>{
  requestDash();
  scene.renderer.domElement.focus({preventScroll:true});
});
network.onDash=reply=>{
  dashPendingUntil=0;
  if(reply.ok){
    dashReadyAt=performance.now()+DASH_COOLDOWN_MS;
    notify('−1 Dương đức · Tốc biến');
    if(running&&!panorama&&!ridingId&&!playingRideId){
      motion.startDash(reply.origin,reply.yaw);
      sfx.trigger('dash');
    }
  }else if(reply.reason==='cooldown'){dashReadyAt=performance.now()+(reply.retryMs??DASH_COOLDOWN_MS);}
  else notify(({merit:'Mỗi 3 niệm tích được 1 âm đức. Hãy xây gạch hoặc quét lá vào xọt để tốc biến.',replay:'Lượt tốc biến này đã được ghi nhận.',storage:'Chưa lưu được lượt tốc biến. Hãy thử lại.',busy:'Hãy kết thúc hoạt động hiện tại để tốc biến.',ground:'Chạm đất rồi bấm Tốc biến.',blocked:'Phía trước bị chắn hoặc có bậc cao. Hãy đổi hướng.'})[reply.reason]);
};
function refreshDash(now:number){
  const show=canDash()&&(!scene.reels||reelsHUD);
  if(dashButton.hidden===show)dashButton.hidden=!show;
  if(!show)return;
  const seconds=Math.ceil((dashReadyAt-now)/1000);
  const disabled=seconds>0||now<dashPendingUntil;
  if(dashButton.disabled!==disabled)dashButton.disabled=disabled;
  const label=seconds>0?`Hồi ${seconds}s`:'Tốc biến';
  if(dashLabel.textContent!==label)dashLabel.textContent=label;
}
function soundButtons(){
  sutra.setMuted(chant.muted);if(chant.muted)rideAudio.stop();
  for(const voice of ['male','female'] as const){el(`voice-${voice}`).setAttribute('aria-pressed',String(chant.voice===voice));}
  el('sound-toggle').setAttribute('aria-pressed',String(chant.muted));el('sound-toggle').textContent=chant.muted?'♪̸':'♪';el('sound-toggle').setAttribute('aria-label',chant.muted?'Bật toàn bộ âm thanh':'Tắt toàn bộ âm thanh');el('sound-toggle').title=chant.muted?'Bật tiếng':'Tắt tiếng';
  el<HTMLInputElement>('chant-enabled').checked=chant.voiceEnabled;el<HTMLInputElement>('sfx-enabled').checked=sfx.enabled;
}
soundButtons();
function audioMenu(open:boolean){el('audio-popover').hidden=!open;el('audio-menu').setAttribute('aria-expanded',String(open));}
el('audio-menu').addEventListener('click',()=>audioMenu(el('audio-popover').hidden));el('audio-close').addEventListener('click',()=>audioMenu(false));
document.addEventListener('pointerdown',e=>{if(!(e.target as Element).closest('#assist'))audioMenu(false);});
chant.onState=state=>{if(chant.speaking)sfx.hushReaction();sutra.setChantSpeaking(chant.speaking);el('audio-status').textContent=({ready:'A Di Đà Phật · Tiếng Việt',playing:'Đang niệm A Di Đà Phật…',muted:'Âm thanh đã tắt',loading:'Đang chuẩn bị giọng niệm…',blocked:'Bấm Nghe thử để mở âm thanh',error:'Chưa tải được âm thanh · Bấm Nghe thử'})[state];};
const prayerNotice = el('prayer');
chant.onPrayer = (count,kind) => {
  prayerNotice.setAttribute('aria-hidden', 'false');
  el('prayer-detail').textContent = kind==='leaf' ? `+${count} niệm · ${count} lá đa đã vào xọt` : count === 1 ? '+1 đóng góp · Một viên gạch đã được lưu' : `+${count} đóng góp · ${count} viên gạch đã được lưu`;
  prayerNotice.classList.remove('visible');
  void prayerNotice.offsetWidth;
  prayerNotice.classList.add('visible');
};
chant.onHide = () => {
  prayerNotice.classList.remove('visible');
  prayerNotice.setAttribute('aria-hidden', 'true');
};
for(const voice of ['male','female'] as const)el(`voice-${voice}`).addEventListener('click',()=>{void chant.unlock();chant.setVoice(voice);soundButtons();});
el('sound-toggle').addEventListener('click',()=>{void chant.unlock();chant.setMuted(!chant.muted);if(chant.muted)sfx.stop();soundButtons();});
el('chant-enabled').addEventListener('change',()=>{chant.setVoiceEnabled(el<HTMLInputElement>('chant-enabled').checked);});
el('sfx-enabled').addEventListener('change',()=>{sfx.setEnabled(el<HTMLInputElement>('sfx-enabled').checked);if(!sfx.enabled)rideAudio.stop();});
el('voice-preview').addEventListener('click',()=>{void chant.preview().then(soundButtons);});
function unlockGameAudio(){
  if(!chant.audioContext||chant.audioContext.state!=='running')void chant.unlock();
  void sfx.load();rideAudio.load();
}
document.addEventListener('pointerdown',unlockGameAudio,{capture:true});
document.addEventListener('keydown',e=>{if(!e.repeat)unlockGameAudio();},{capture:true});
function autoPresentation(){
  outing=undefined;
  closeSettingsForReelsPlay();
  if (!autoWatching) {
    assistCamera.begin(yaw,pitch);
    assistTarget=undefined;
    autoPhase='idle';
  }
  autoWatching=true;running=false;panorama=true;clearControls();document.exitPointerLock?.();
  if(workshopMode){workshopMode=false;catalogOpen=false;el('touch-build-label').textContent='Xây';document.body.classList.remove('workshop-mode','kit-open');el('kit').hidden=el('quick-kit').hidden=el('kit-toggle').hidden=true;el('workshop-button').classList.remove('selected');}
  el('welcome').hidden=el('pause').hidden=el('scene-caption').hidden=true;
  document.body.classList.add('playing','panorama','auto-watching');scene.target(null);scene.workshop.preview(null);guideProject(selectedProject);audioMenu(false);
  el('view-toggle').querySelector('span')!.textContent='Tự tay xây';
}
function guideProject(id:ProjectId){
  if(selectedProject!==id||scene.selectedProject!==id){selectedProject=id;scene.selectProject(id);}
  const project=PROJECTS.find(p=>p.id===id)!;
  document.querySelectorAll('.project-title').forEach(t=>t.textContent=project.name);
  el('project-description').textContent=project.description;
  el('chapter-number').textContent=project.icon;
  document.querySelectorAll<HTMLElement>('[data-project]').forEach(b=>{
    const selected=!workshopMode&&b.dataset.project===id;
    b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));
  });
  progress();
}
function requestAuto(){if(!loaded||!network.connected||!autoRequested)return;autoRequested=false;autoPresentation();network.room!.send('auto-build',{action:'place',project:selectedProject});}
el('auto-build').addEventListener('click',async()=>{
  void chant.unlock();if(area==='visit'||switchingArea||autoPending||ridingId||playingRideId)return;autoPending=true;el<HTMLButtonElement>('auto-build').disabled=true;
  if(autoActive){cancelAssist();return;}
  el('auto-label').textContent='Đang chuẩn bị…';autoRequested=true;
  if(!network.connected)await connect();
  if(network.connected)requestAuto();else{autoRequested=false;autoPending=false;el<HTMLButtonElement>('auto-build').disabled=false;el('auto-label').textContent='Thử kết nối lại';notify(el('join-message').textContent??'Chưa kết nối được.');}
});
function cancelAssist(){
  autoRequested=false;
  if(stoppingAssist)return;
  if(network.connected && (autoActive||autoPending)){
    stoppingAssist=true;
    autoPending=true;
    autoButton.disabled=true;
    el('auto-label').textContent='Đang dừng…';
    network.room?.send('auto-build',{action:'cancel',project:selectedProject});
  }else{
    autoPending=false;
    autoButton.disabled=false;
  }
}
function stopAutoView(){
  if(autoActive||autoPending)cancelAssist();
  if(autoWatching){yaw=assistCamera.yaw;pitch=assistCamera.pitch;}
  autoWatching=false;document.body.classList.remove('auto-watching');
}
network.onAutoStatus=(s:AutoStatus)=>{
  if(stoppingAssist && s.active)return;
  stoppingAssist=false;
  if(s.active&&!autoActive)sfx.trigger('start');
  if(s.phase==='cancelled'&&autoActive)sfx.trigger('pause');
  if(s.active&&!autoWatching)autoPresentation();
  autoActive=s.active;autoPending=false;autoPhase=s.phase;assistTarget=s.target;el<HTMLButtonElement>('auto-build').disabled=false;
  el('auto-build').title=s.active?'Dừng xây tự động':'Tự đi và xây liên tục cho công trình đang chọn';el('auto-build').setAttribute('aria-pressed',String(s.active));el('auto-symbol').textContent=s.active?'■':'✦';
  el('auto-label').textContent=s.active?'Dừng lại':'Tự Động';
  const messages:Record<AutoStatus['phase'],string>={
    idle:'Bấm một lần để xây liên tục',
    walking:'Đang đi đến chỗ xây…',
    building:'Đang đặt gạch…',
    finishing:'Đã lưu gạch · Đang chuẩn bị viên tiếp theo',
    waiting:'Đang chờ lối tới chỗ xây…',
    done:'Đã kết thúc lượt xây',
    cancelled:'Đã dừng xây',
    blocked:'Chưa tìm được đường. Hãy đổi vị trí hoặc công trình rồi thử lại.',
    complete:'Đã hoàn thành công trình',
    error:'Chưa lưu được viên gạch. Bấm Tự Động để thử lại.'
  };
  const message=s.placed>0 ? `${messages[s.phase]} · Lượt này ${s.placed} viên` : messages[s.phase];
  if(el('auto-description').textContent!==message)el('auto-description').textContent=message;
  el('assist').classList.toggle('is-working',s.active);
  if (scene.reels) el('reels-status').textContent = s.phase === 'idle' ? '' : message;
};
function progress() {
  el('progress-label').textContent=workshopMode?'Cấu kiện đã ghép':'Tiến độ công trình';
  if(workshopMode){const count=scene.workshop.state.pieces.size;el('progress-percent').textContent=String(count);el('built-count').textContent=String(count);el('total-count').textContent=String(WORKSHOP.limit);el('progress-fill').style.width=`${count/WORKSHOP.limit*100}%`;el('score').textContent=String(score);return;}
  const project=scene.projectProgress(selectedProject);
  const visibleBuilt=area==='visit'&&scene.projectOpen(selectedProject)?project.total:project.built;
  const percent=Math.floor(visibleBuilt/project.total*100);
  el('progress-percent').textContent=`${percent}%`;el('progress-fill').style.width=`${percent}%`;
  el('built-count').textContent=visibleBuilt.toLocaleString('vi');el('total-count').textContent=project.total.toLocaleString('vi');el('score').textContent=String(score);
  if(percent===100) el('save-status').textContent=scene.projectOpen(selectedProject)?'Hoàn thành ✧':'Hoàn thành · Chờ duyệt';
  else if(el('save-status').textContent?.startsWith('Hoàn thành'))el('save-status').textContent=loaded?'Đã lưu ✓':'Bản thiết kế';
}
progress();
function refreshProjectCatalog(){
  const openCount=PROJECTS.filter(p=>scene.projectOpen(p.id)).length;
  el('scene-caption').querySelector('span')!.textContent=`CHÙA AN LẠC · ${openCount} CÔNG TRÌNH`;
  if(!joined)el('place-detail').textContent=`${openCount} công trình · Nhiều tấm lòng`;
  for(const button of library.querySelectorAll<HTMLButtonElement>('[data-project]')){
    const id=button.dataset.project as ProjectId,open=scene.projectOpen(id);
    button.hidden=area==='visit'&&!open;
    const badge=button.querySelector<HTMLElement>('[data-opening]')!;
    badge.hidden=area!=='build';
    const count=scene.projectProgress(id);
    badge.textContent=open?'Đã mở ở Tham Quan':count.built===count.total?'Hoàn thành · Chờ duyệt':'Đang xây · Chưa mở cửa';
  }
}
network.onPublication=entry=>{
  scene.publish(entry);refreshProjectCatalog();progress();
  notify((PROJECTS.find(p=>p.id===entry.project)?.name??'Công trình')+' đã mở cửa ở Tham Quan.');
};
// The landing panorama is available before authentication. A stale HTTP response can only
// add an immutable release, so it cannot overwrite a newer room snapshot.
void fetch('/api/publications').then(async r=>{if(r.ok)for(const entry of await r.json() as Publication[])scene.publish(entry);})
  .then(refreshProjectCatalog).catch(()=>{});
network.onSnapshot=s=>{
  if(s.area&&s.area!==area)return;
  for(const entry of s.publications??[])scene.publish(entry);
  grove.setClock(s.serverTime);scene.residents.setClock(s.serverTime);
  builders.clear();reactions.clear();scene.reset(s.blocks,s.pieces);revision=s.revision;built=s.built;seeded=s.seeded;total=s.total;score=s.score;loaded=true;progress();
  el('save-status').textContent='Đã lưu ✓';el('join-message').textContent='Đã kết nối. Nhấp một lần nữa để bước vào thế giới.';
  el('join').querySelector('span')!.textContent=area==='visit'?'Vào Tham Quan':'Vào Công Trình';el<HTMLButtonElement>('join').disabled=false;
  el('kit-start').textContent='Bắt đầu xây ↗';
  refreshProjectCatalog();progress();
  if(visiting&&!awaitingArrival) {
    awaitingArrival=true;
    network.room!.send('travel',{station:visiting});
  }
  if (manualTouchJoin) {
    manualTouchJoin = false;
    if (!autoRequested && !autoPending && !settingsOpen && !catalogOpen) enter();
  }
  requestAuto();
};
network.onBuild=e=>{
  if(e.revision<=revision)return;
  if(e.revision!==revision+1){network.room?.send('ready',{});return;}
  revision=e.revision;built++;scene.setBlock(e.block);
  confirmedWork(e.actorSession,e.playerId,blockSite(e.block,e.block.material),false,!!e.automatic,e.tool);
  if(e.playerId===network.guest?.id){score=e.score;if(!e.actorSession||e.actorSession===network.room?.sessionId)chant.confirm();}
  const owner=scene.world.owners.get(key(e.block.x,e.block.y,e.block.z));
  if(owner){const progress=scene.projectProgress(owner);if(progress.built===progress.total&&!celebrated.has(owner)){celebrated.add(owner);sfx.trigger('complete');notify(`Đã hoàn thành ${PROJECTS.find(p=>p.id===owner)!.name}${scene.projectOpen(owner)?' ✧':' · Chờ duyệt mở cửa'}`);}}
  el('save-status').textContent='Đã lưu ✓';progress();if(catalogOpen)refreshProjectCatalog();
};
network.onUndo=e=>{if(e.revision<=revision)return;if(e.revision!==revision+1){network.room?.send('ready',{});return;}revision=e.revision;built--;scene.setBlock(e.block,true);reactOwner(e.playerId,'sad');if(e.playerId===network.guest?.id)score=e.score;progress();if(catalogOpen)refreshProjectCatalog();notify('Quản trị viên vừa hoàn tác một viên gạch.');};
function pieceEvent(event:PieceEvent,removed:boolean){
  if(event.revision<=revision)return;if(event.revision!==revision+1){network.room?.send('ready',{});return;}
  revision=event.revision;scene.workshop.update(event.piece,removed);
  if(!event.administrative)
    confirmedWork(event.actorSession,event.playerId,pieceSite(event.piece),removed,false,event.tool);
  else if(removed)reactOwner(event.playerId,'sad');
  if(event.playerId===network.guest?.id){
    score=event.score;
    if(removed)notify(event.administrative?'Quản trị viên vừa hoàn tác một cấu kiện của bạn.':'Đã gỡ cấu kiện của bạn · −1 đóng góp.');
    else if(!event.actorSession||event.actorSession===network.room?.sessionId)chant.confirm();
  }
  el('save-status').textContent='Đã lưu ✓';progress();
}
network.onPieceBuild=e=>pieceEvent(e,false);network.onPieceRemove=e=>pieceEvent(e,true);
function buildSound(block:Vec3&{material:number},own:boolean,remove=false,tool?:ToolId){const d=Math.hypot(block.x-body.x,block.y-body.y,block.z-body.z);if(!own&&d>18)return;const pan=Math.sin(Math.atan2(block.x-body.x,body.z-block.z)-yaw);sfx.trigger(remove?'remove':'build',block.material,own?1:Math.max(0,1-d/18)*.6,own?0:pan,tool);}
function confirmedWork(session:string|undefined, playerId:string, site:WorkSite & {target:Vec3}, removed:boolean, automatic:boolean, tool?:ToolId) {
  if(document.hidden)return;
  // Older local servers identify the builder by account. Prefer the nearest matching body there.
  if(!session){
    let closest=Infinity;
    network.room?.state?.players?.forEach((p,id)=>{
      const d=Math.hypot(p.x-site.target.x,p.y+1-site.target.y,p.z-site.target.z);
      if(p.playerId===playerId && d<closest){session=id;closest=d;}
    });
  }
  const own=session===network.room?.sessionId;
  site.tool=tool??(own?network.selectedTool:readTool(session&&network.room?.state?.players?.get(session)?.tool));
  const contact=()=>{
    if(document.hidden)return;
    const {x,y,z}=site.target;
    buildSound({x,y,z,material:site.material},own,removed,site.tool);
    if(!removed){
      react(session,'smile');
      const cell={x:x-.5,y:y-.5,z:z-.5};
      scene.bloom(cell);
      if(automatic&&own)scene.markTarget(cell);
    }
  };
  if(session && network.room?.state?.players?.has(session))
    builder(session).confirm(site,removed?'remove':'place',automatic,contact);
  else contact();
}
network.onPlayers=(players,serverAt,receivedAt)=>{
  if(area==='visit'&&network.room){
    const leaves=network.room.state.leaves;
    if(leaves){grove.sync(leaves.values());scene.banyan.sync(leaves.values(),grove.time);}
    const own=network.room.state.players.get(network.room.sessionId);
    if(own&&score!==own.score){score=own.score;el('score').textContent=String(score);}
  }
  for(const [id,p]of players){
    let track=tracks.get(id);if(!track){track=new PoseTrack();tracks.set(id,track);}
    track.push(p,serverAt,receivedAt);
    const actor=network.room?.state.players.get(id);
    if(actor){
      const expression=actorReaction(id).motion.observe(p,serverAt,actor.vehicleId,actor.playRideId);
      // Boarding sends the local client a travel reset before the next pose packet.
      // Use its own seat transition below, and the replicated pose for observers.
      if(expression&&(expression!=='laugh'||id!==network.room?.sessionId))react(id,expression);
    }
    if(id===network.room?.sessionId&&running&&loaded&&!network.room.state.players.get(id)?.vehicleId&&!network.room.state.players.get(id)?.playRideId)motion.reconcile(p,network.ping);
  }
  for(const id of tracks.keys())if(!players.has(id)){tracks.delete(id);builders.delete(id);reactions.delete(id);grove.forget(id);}
};
network.onGroveWork=e=>{
  const room=network.room;
  if(area!=='visit'||!room)return;
  grove.setClock(e.serverTime);grove.work(e);
  const own=e.actorSession===room.sessionId,actor=room.state.players?.get(e.actorSession);
  const count=e.leafCount??e.leafIds.length;
  if(actor){
    scene.banyan.work(e.action,e.leafIds,actor,actor.yaw,count);
    const distance=own?0:Math.hypot(actor.x-body.x,actor.z-body.z);
    if(distance<10 && (e.action==='sweep'||e.action==='empty'))rideAudio.play('dry-leaves',.33*(1-distance/10),e.action==='empty'?.88:1.08,0,.67);
    if(distance<10)sfx.trigger(e.action==='empty'?'leaf-drop':e.action,0,1-distance/10);
  }
  if(own&&e.action==='empty'&&count){
    chant.confirm('leaf',count);
    if(scene.reels&&reelsHUD)el('reels-status').textContent=`+${count.toLocaleString('vi-VN')} niệm A Di Đà Phật · Tổng ${e.recitations.toLocaleString('vi-VN')} niệm`;
  }
  if(e.action==='empty'&&count)react(e.actorSession,'smile');
};
network.onRing=event=>{
  if(document.hidden)return;
  const distance=Math.hypot(body.x-event.x,body.y-event.y,body.z-event.z);
  if(distance>25)return;
  const pan=Math.sin(Math.atan2(event.x-body.x,body.z-event.z)-yaw);
  builder(event.actorSession).strikeInstrument(event.instrument,{
    x:event.x+(event.instrument==='wooden-fish'?.35:0),
    y:event.y+(event.instrument==='wooden-fish'?.89:1.56),z:event.z+.12
  },()=>{
    scene.interior.strike(event.instrument);
    sfx.trigger(event.instrument==='bell'?'temple-bell':'wooden-fish',5,Math.max(.08,1-distance/26),pan);
  });
};
network.onPractice=(id,tool)=>{if(!document.hidden){builder(id).practice(tool);react(id,'annoyed');}};
network.onTravel=p=>{reactions.delete(network.room?.sessionId??'');builders.delete(network.room?.sessionId??'');sfx.trigger('travel');Object.assign(body,p,{vy:0,grounded:false});motion.reset();tracks.get(network.room?.sessionId??'')?.clear();yaw=p.yaw;pitch=p.pitch;clearControls();scene.playerView.reset();if(visiting){visiting=undefined;awaitingArrival=false;enter(true);}};
network.onReject=code=>{
  if(['GROVE_EMPTY','PLAY_BUILD'].includes(code))react(network.room?.sessionId,'sad');
  if(['OCCUPIED','REACH','SUPPORT'].includes(code))react(network.room?.sessionId,'annoyed');
  if(code.startsWith('GROVE_')){notify(ERRORS[code]??'Hãy thử lại thao tác quét lá.');return;}if(code.startsWith('RIDE')||code.startsWith('PLAY')||code==='RIDING'){notify(ERRORS[code]??'Chưa thể dùng xe.');return;}if(visiting){visiting=undefined;awaitingArrival=false;notify(ERRORS[code]??'Chưa đến được công trình.');return;}builders.get(network.room?.sessionId??'')?.cancelPreparation();sfx.trigger('reject');el('save-status').textContent='Chưa đặt gạch';notify(ERRORS[code]??'Không thể đặt gạch lúc này.');};
network.onDisconnect=()=>{
  reactions.clear();
  dashReadyAt=dashPendingUntil=0;
  grove.reset();scene.banyan.sync([],grove.time);
  rideAudio.stop();ridingId=playingRideId=availablePlayRide='';parkButton.hidden=true;document.body.classList.remove('riding','park-riding');el('ride-panel').hidden=true;
  playGarden.update(undefined,scene.voxels);
  manualTouchJoin = false; visiting=undefined;awaitingArrival=false;resumeFromDialog=false;sutra.leave();library.close();
  chant.clear();sfx.stop();builders.clear();autoActive=autoPending=autoRequested=autoWatching=stoppingAssist=false;
  document.body.classList.remove('auto-watching');
  autoButton.disabled=false;
  el('auto-label').textContent='Tự Động';el('auto-description').textContent='Mất kết nối · Bấm để kết nối lại';
  scene.workshop.preview(null);scene.target(null);catalogOpen=false;el('kit').hidden=true;
  document.body.classList.remove('kit-open');running=false;clearControls();loaded=false;document.exitPointerLock?.();
  el('connection').classList.add('offline');el('connection').lastChild!.textContent=' Mất kết nối';
  el('pause-title').textContent='Kết nối bị gián đoạn';el('pause-text').textContent='Các viên gạch đã xác nhận vẫn được lưu. Kết nối lại để tiếp tục.';
  el('resume').textContent='Kết nối lại ↗';el('pause').hidden=false;
  if (scene.reels) {
    joinButton.disabled=false;
    el('reels-status').textContent='Mất kết nối. Bấm vào chùa để kết nối lại.';
  }
};
function connect(station:Station=workshopMode?'workshop':'temple') {
  return connecting ??= connectOnce(station).finally(() => { connecting = undefined; });
}
async function connectOnce(station:Station) {
  tracks.clear();motion.reset();
  if (scene.reels) el('reels-status').textContent = '';
  el<HTMLButtonElement>('join').disabled=true;el('join-message').textContent='Đang mở cổng chùa…';
  try {yaw=0;pitch=workshopMode?-.4:-.12;await network.connect(el<HTMLInputElement>('player-name').value,station,area);joined=true;el('connection').classList.remove('offline');el('connection').lastChild!.textContent=' Đã kết nối';}
  catch(e){manualTouchJoin=false;visiting=undefined;awaitingArrival=false;el('join-message').textContent=e instanceof Error?e.message:'Chưa kết nối được.';el<HTMLButtonElement>('join').disabled=false;if(scene.reels)el('reels-status').textContent=el('join-message').textContent;}
}
function enter(useArrival=false) {
  if(!loaded||!network.connected)return;
  clearControls();
  closeSettingsForReelsPlay();
  if (scene.reels) el('reels-status').textContent = '';
  const returningFromAssist=autoWatching;
  stopAutoView();
  catalogOpen=false;el('kit').hidden=true;document.body.classList.remove('kit-open');el('quick-kit').hidden=!workshopMode;
  el('welcome').hidden=true;el('pause').hidden=true;el('scene-caption').hidden=true;document.body.classList.add('playing');document.body.classList.remove('panorama');running=true;panorama=false;if(!returningFromAssist)scene.playerView.reset();
  el('view-toggle').querySelector('span')!.textContent='Ngắm toàn cảnh';
  const p=network.room?.state?.players?.get(network.room.sessionId);
  if(p&&!useArrival)Object.assign(body,{x:p.x,y:p.y,z:p.z,vy:p.vy,grounded:p.grounded});
  motion.reset();
  scene.camera.rotation.order='YXZ';
  scene.renderer.domElement.focus({preventScroll:true});
  refreshTouchHUD();
  if (preferences.touchLayout || (scene.reels && reelsHUD)) return;
  const result=scene.renderer.domElement.requestPointerLock?.();
  if(result) result.catch(()=>notify('Giữ chuột phải để nhìn quanh. Nhấp trái để xây.'));
}
el('join').addEventListener('click', () => {
  if (loaded && network.connected) { enter(); return; }
  manualTouchJoin = true;
  void connect();
});
el('resume').addEventListener('click',async()=>{if(network.connected)enter();else{el<HTMLButtonElement>('resume').disabled=true;try{await network.connect(el<HTMLInputElement>('player-name').value,workshopMode?'workshop':'temple',area);el('resume').textContent='Tiếp tục khám phá ↗';el('pause-title').textContent='Đã trở lại chùa';el('pause-text').textContent='Nhấp tiếp tục để bước vào thế giới.';}catch{notify('Chưa kết nối được. Hãy kiểm tra máy chủ.');}finally{el<HTMLButtonElement>('resume').disabled=false;}}});
function pause(){sfx.trigger('pause');running=false;clearControls();refreshTouchHUD();if(joined&&network.connected)el('pause').hidden=false;}
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement){lockedBefore=true;running=true;el('pause').hidden=true;}else if(lockedBefore){lockedBefore=false;if(!panorama&&!catalogOpen&&!modalOpen())pause();}});
function releaseInput() {
  clearControls();
  if(ridingId){rideAudio.stop();network.room?.send('vehicle-drive',{seq:++seq,throttle:0,steer:0,brake:true});}
  else if (running && network.connected&&!playingRideId) network.room?.send('input',{...idleInput(),yaw,pitch,seq:++seq});
}
window.addEventListener('blur', releaseInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseInput();});
const toggleBlueprint=()=>{
  if(area!=='build')return;
  sfx.trigger('select');
  scene.setBlueprintVisible(!scene.blueprintVisible);
  el<HTMLInputElement>('settings-blueprint').checked=scene.blueprintVisible;
  el('blueprint-state').textContent=scene.blueprintVisible?'Đang hiển thị':'Đã ẩn';
};
el('settings-blueprint').addEventListener('change',toggleBlueprint);
const overview=()=>workshopMode?scene.workshopOverview():scene.overview(outing??selectedProject);
function toggleView(){
  sfx.trigger('select');
  if(!joined){el('welcome').hidden=!el('welcome').hidden;el('view-toggle').querySelector('span')!.textContent=el('welcome').hidden?(area==='visit'?'Vào Tham Quan':'Vào Công Trình'):'Ngắm toàn cảnh';overview();return;}
  if(panorama){enter();return;}
  panorama=true;running=false;clearControls();document.exitPointerLock?.();el('pause').hidden=true;document.body.classList.add('panorama');overview();el('view-toggle').querySelector('span')!.textContent=area==='visit'?'Trở lại Tham Quan':'Trở lại Công Trình';
}
el('view-toggle').addEventListener('click',toggleView);
function openGameDialog(dialog:HTMLDialogElement){
  if(dialog.open)return;
  resumeFromDialog=running;
  releaseInput();running=false;lockedBefore=false;
  if(document.pointerLockElement)document.exitPointerLock?.();
  el('pause').hidden=true;audioMenu(false);
  dialog.showModal();refreshTouchHUD();
}
function openPortrait(){
  wardrobe.prepare();openGameDialog(wardrobe.dialog);
}
for(const b of document.querySelectorAll('#character-open,[data-character-open]'))b.addEventListener('click',openPortrait);
document.addEventListener('keydown',e=>{
  if(e.code!=='KeyN'||e.repeat||e.ctrlKey||e.altKey||e.metaKey||(e.target instanceof Element&&e.target.closest('input,textarea,select,[contenteditable=true]'))||modalOpen())return;
  e.preventDefault();openPortrait();
});
for(const dialog of [library,sutra.dialog,wardrobe.dialog]){
  dialog.addEventListener('close',()=>{
    const resume=resumeFromDialog;resumeFromDialog=false;
    if(resume&&!panorama&&!catalogOpen&&network.connected)enter();
  });
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const rect=dialog.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dialog.close();
  });
}
function openLibrary(section:string){
  refreshProjectCatalog();
  if(area==='visit'&&section==='tools')return;
  el('library-projects').hidden=section!=='projects';
  el('library-tools').hidden=section!=='tools';
  el('library-outing').hidden=section!=='outing';
  el('library-title').textContent=section==='tools'?'Dụng cụ xây dựng':section==='outing'?'Đi chơi trong khuôn viên':'Khám phá công trình';
  for(const tab of library.querySelectorAll<HTMLButtonElement>('[data-library]'))
    tab.setAttribute('aria-pressed',String(tab.dataset.library===section));
  library.scrollTop=0;
  openGameDialog(library);
}
document.querySelectorAll<HTMLElement>('[data-library]').forEach(b=>b.addEventListener('click',()=>openLibrary(b.dataset.library!)));
library.querySelector('[data-close-library]')!.addEventListener('click',()=>library.close());
function showTool(){
  for(const b of library.querySelectorAll<HTMLElement>('[data-tool]'))
    b.setAttribute('aria-pressed',String(b.dataset.tool===network.selectedTool));
  const name=TOOLS.find(tool=>tool.id===network.selectedTool)!.name;
  document.querySelector<HTMLElement>('.site-toolbar [data-library=tools]')!.title='Dụng cụ đang cầm · '+name;
}
for(const b of library.querySelectorAll<HTMLElement>('[data-tool]'))b.addEventListener('click',()=>{
  network.setTool(readTool(b.dataset.tool));showTool();library.close();
});
showTool();guideProject(selectedProject);
document.querySelectorAll<HTMLElement>('[data-orbit]').forEach(b=>b.addEventListener('click',()=>scene.adjustOverview(b.dataset.orbit!)));
document.querySelectorAll<HTMLButtonElement>('[data-project]').forEach(button=>button.addEventListener('click',()=>{
  resumeFromDialog=false;library.close();stopAutoView();
  workshopMode=false;catalogOpen=false;el('touch-build-label').textContent='Xây';document.body.classList.remove('workshop-mode','kit-open');el('workshop-button').classList.remove('selected');el('kit').hidden=el('kit-toggle').hidden=el('quick-kit').hidden=el('reels-kit').hidden=true;
  outing=undefined;guideProject(button.dataset.project as ProjectId);
  el('welcome').hidden=el('pause').hidden=el('scene-caption').hidden=true;
  running=false;panorama=true;releaseInput();document.body.classList.add('panorama');scene.overview(selectedProject);
  el('view-toggle').querySelector('span')!.textContent=joined?(area==='visit'?'Trở lại Tham Quan':'Trở lại Công Trình'):(area==='visit'?'Vào Tham Quan':'Vào Công Trình');
}));
el('visit-project').addEventListener('click',()=>{if(!workshopMode)void visit(outing??selectedProject);});
for(const b of library.querySelectorAll<HTMLButtonElement>('[data-destination]'))b.addEventListener('click',()=>{
  const destination=b.dataset.destination as 'parking'|'meditation-garden'|'banyan-grove'|'play-garden'|'sutra-hall'|'sanctuary';
  resumeFromDialog=false;library.close();stopAutoView();
  workshopMode=false;catalogOpen=false;document.body.classList.remove('workshop-mode','kit-open');
  for(const id of ['quick-kit','kit','kit-toggle','reels-kit'])el(id).hidden=true;
  outing=destination==='parking'||destination==='meditation-garden'||destination==='banyan-grove'?destination:undefined;
  if(destination==='sutra-hall'||destination==='play-garden')guideProject(destination);
  if(destination==='sanctuary')guideProject('main-hall');
  panorama=true;running=false;el('welcome').hidden=el('pause').hidden=el('scene-caption').hidden=true;overview();
  if(area==='build')void changeArea('visit',destination);else void visit(destination);
});
async function visit(destination:Station){
  if(visiting)return;
  visiting=destination;
  if(loaded&&network.connected){awaitingArrival=true;network.room!.send('travel',{station:visiting});}
  else {await connect();if(!network.connected)notify(el('join-message').textContent||'Chưa kết nối được.');}
}
function areaLabels(){
  const visitingCampus=area==='visit';
  refreshProjectCatalog();
  document.body.classList.toggle('visit-area',visitingCampus);
  for(const button of document.querySelectorAll<HTMLButtonElement>('[data-change-area]')){
    button.textContent=visitingCampus?'Công Trình':'Về Tham Quan';
    button.title=visitingCampus?'Đến Công Trình để cùng xây với cộng đồng':'Trở về khu chùa đã hoàn thiện';
    button.disabled=switchingArea;
  }
  el('area-label').textContent=visitingCampus?'THAM QUAN':'CÔNG TRÌNH';
  el('join').querySelector('span')!.textContent=visitingCampus?'Vào Tham Quan':'Vào Công Trình';
  const heading=el('welcome').querySelector('h1')!;
  heading.innerHTML=visitingCampus?'Mời bạn ghé<br><em>chùa An Lạc.</em>':'Cùng dựng nên<br><em>một miền an lạc.</em>';
  el('welcome').querySelector('.intro')!.textContent=visitingCampus?'Vào chánh điện, nghe kinh hoặc ghé Sân đa công quả để quét lá. Chọn Đi chơi để tới từng nơi.':'Cùng đi tới công trình đang xây, chọn một dụng cụ và góp từng viên gạch.';
  el<HTMLInputElement>('settings-blueprint').disabled=visitingCampus;
}
async function changeArea(next:'visit'|'build',destination:Station='temple'){
  if(next===area||switchingArea||visiting)return;
  switchingArea=true;areaLabels();
  try{
    if(connecting)await connecting;
    resumeFromDialog=false;if(library.open)library.close();sutra.leave();audioMenu(false);
    releaseInput();lockedBefore=false;document.exitPointerLock?.();stopAutoView();chant.clear();sfx.stop();rideAudio.stop();
    running=joined=loaded=false;panorama=true;revision=-1;
    if(network.room)await network.disconnect();
    for(const id of scene.avatars.keys())scene.removeAvatar(id);
    grove.reset();scene.banyan.sync([],grove.time);
    tracks.clear();builders.clear();motion.reset();playingRideId=ridingId=availablePlayRide='';
    autoActive=autoPending=autoRequested=autoWatching=stoppingAssist=false;autoButton.disabled=false;
    el('auto-label').textContent='Tự Động';el('auto-symbol').textContent='✦';
    el('auto-build').setAttribute('aria-pressed','false');el('assist').classList.remove('is-working');
    el('auto-description').textContent='Bấm một lần để xây liên tục';
    document.body.classList.remove('riding','park-riding','workshop-mode','kit-open','auto-watching');
    el('ride-panel').hidden=parkButton.hidden=true;
    el('touch-jump').querySelector('span')!.textContent='Nhảy / Leo';el('touch-build-label').textContent='Xây';
    workshopMode=catalogOpen=false;
    for(const id of ['kit','quick-kit','kit-toggle','reels-kit'])el(id).hidden=true;
    area=next;scene.setArea(next);if(next==='visit'&&!scene.projectOpen(selectedProject))guideProject('main-hall');areaLabels();
    outing=destination==='parking'||destination==='meditation-garden'||destination==='banyan-grove'?destination:undefined;
    el('pause').hidden=el('welcome').hidden=el('scene-caption').hidden=true;overview();
    await visit(destination);
  }finally{switchingArea=false;areaLabels();}
}
document.querySelectorAll<HTMLButtonElement>('[data-change-area]').forEach(button=>{
  button.addEventListener('click',()=>{void changeArea(area==='visit'?'build':'visit');});
});
areaLabels();
function atReadingPorch(){
  return area==='visit'&&scene.projectOpen('reading-porch')&&
    ((panorama&&!autoWatching&&!workshopMode&&!outing&&selectedProject==='reading-porch')||(joined&&loaded&&insideReadingPorch(body)));
}
function canListen(){
  return !ridingId&&!playingRideId&&(atReadingPorch()||(!workshopMode&&panorama&&!autoWatching&&(outing==='meditation-garden'||(!outing&&selectedProject==='sutra-hall')))
    ||(joined&&loaded&&(insideSutraHall(body)||insideMeditationGarden(body))));
}
for(const id of ['listen-open','reels-listen'])el(id).addEventListener('click',()=>{
  if(canListen()){el('sutra-title').textContent=atReadingPorch()?'Hiên kinh Từ Tâm':(insideMeditationGarden(body)||outing==='meditation-garden')?'Vườn nghe kinh':'Pháp đường Tịnh Âm';openGameDialog(sutra.dialog);}
});
const gateButton=el<HTMLButtonElement>('area-gate');
gateButton.addEventListener('click',()=>{
  if(running&&!ridingId&&!playingRideId&&nearAreaGate(body))void changeArea(area==='visit'?'build':'visit');
});
const instrumentButton=el<HTMLButtonElement>('ring-instrument');
network.onHorn=e=>{
  const dx=e.x-body.x,dz=e.z-body.z,range=Math.hypot(dx,dz);
  if(range<24)rideAudio.horn(e.bicycle,Math.max(.03,1-range/24),Math.max(-1,Math.min(1,(dx*Math.cos(yaw)-dz*Math.sin(yaw))/12)));
};
function ringInstrument(){
  if(running&&ridingId&&!modalOpen()){network.room?.send('vehicle-horn');return;}
  if(running&&!ridingId&&!playingRideId&&!modalOpen()&&nearbyTempleInstrument(body)){
    unlockGameAudio();
    if(chant.muted||!sfx.enabled)notify('Âm thanh đang tắt. Bật tiếng và hiệu ứng trong cài đặt để nghe nhạc cụ.');
    network.room?.send('ring');
  }
}
instrumentButton.addEventListener('click',ringInstrument);
function refreshExploration(){
  const atGate=running&&!switchingArea&&!ridingId&&!playingRideId&&!modalOpen()&&nearAreaGate(body);
  if(gateButton.hidden===atGate)gateButton.hidden=!atGate;
  if(atGate){
    const text=(area==='visit'?'Vào Công Trình':'Về Tham Quan')+(canUseTouchControls()?'':' · F');
    if(gateButton.textContent!==text)gateButton.textContent=text;
  }
  const instrument=running&&!ridingId&&!modalOpen()?nearbyTempleInstrument(body):undefined;
  const horn=!!(running&&ridingId&&!modalOpen());
  if(instrumentButton.hidden===!!(instrument||horn))instrumentButton.hidden=!(instrument||horn);
  if(horn){const label=(scene.vehicles.pose(ridingId)?.kind==='bicycle'?'Reng chuông':'Bấm còi')+(canUseTouchControls()?'':' · G');if(instrumentButton.textContent!==label)instrumentButton.textContent=label;}
  if(instrument){
    const label=(instrument==='bell'?'Thỉnh chuông':'Gõ mõ')+(canUseTouchControls()?'':' · G');
    if(instrumentButton.textContent!==label)instrumentButton.textContent=label;
  }
  document.body.classList.toggle('visiting-campus',!!outing);
  const touring=panorama&&!autoWatching&&!catalogOpen&&(scene.reels||el('welcome').hidden);
  if(document.body.classList.contains('touring')!==touring)document.body.classList.toggle('touring',touring);
  if(overviewControls.hidden===touring)overviewControls.hidden=!touring;
  const visit=el<HTMLButtonElement>('visit-project');visit.disabled=!!visiting;visit.hidden=workshopMode;
  const listen=canListen();
  for(const id of ['listen-open','reels-listen'])if(el(id).hidden===listen)el(id).hidden=!listen;
  if(!listen&&sutra.dialog.open)sutra.leave();
}
function setKit(open:boolean){sfx.trigger(open?'open':'close');catalogOpen=open;el('kit').hidden=!open;document.body.classList.toggle('kit-open',open);if(open){running=false;clearControls();document.exitPointerLock?.();el('pause').hidden=true;}else if(joined&&!panorama)enter();}
function choosePiece(id:string){
  sfx.trigger('select');
  selectedPiece=id;removeMode=false;const p=PIECE_MAP.get(id)!;
  el<HTMLSelectElement>('reels-piece').value=id;
  el('reels-remove').setAttribute('aria-pressed','false');
  el('touch-build-label').textContent='Xây';
  document.querySelectorAll<HTMLElement>('[data-piece],[data-quick-piece]').forEach(b=>{const selected=(b.dataset.piece??b.dataset.quickPiece)===id;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));});
  el('piece-name').textContent=p.name;el('piece-description').textContent=p.description;el('piece-size').textContent=dimensions(id,rotation);el('piece-remove').classList.remove('selected');
}
function rotatePiece(){sfx.trigger('rotate');rotation=(rotation+1)%4;el('piece-angle').textContent=`${rotation*90}°`;el('piece-size').textContent=dimensions(selectedPiece,rotation);}
function toggleRemove(){sfx.trigger('select');removeMode=!removeMode;el('reels-remove').setAttribute('aria-pressed',String(removeMode));el('touch-build-label').textContent=removeMode?'Gỡ':'Xây';el('piece-remove').classList.toggle('selected',removeMode);notify(removeMode?'Ngắm cấu kiện của bạn để gỡ.':'Đã trở lại chế độ đặt cấu kiện.');}
el('workshop-button').addEventListener('click',()=>{
  resumeFromDialog=false;library.close();stopAutoView();
  outing=undefined;workshopMode=true;el('touch-build-label').textContent=removeMode?'Gỡ':'Xây';document.body.classList.add('workshop-mode');el('workshop-button').classList.add('selected');document.querySelectorAll('[data-project]').forEach(b=>b.classList.remove('selected'));
  document.querySelectorAll('.project-title').forEach(t=>t.textContent='Xưởng kiến trúc');el('chapter-number').textContent='05';el('project-description').textContent='12 cấu kiện · Lưới 25 cm · Tự do ghép';
  el('kit-toggle').hidden=false;el('quick-kit').hidden=!joined;
  if(joined)network.room?.send('travel',{station:'workshop'});
  if(!panorama)toggleView();else overview();
  el('reels-kit').hidden=false;
  if(scene.reels){if(loaded&&network.connected)enter();else{manualTouchJoin=true;void connect('workshop');}}
  else setKit(true);
  progress();
});
el('kit-toggle').addEventListener('click',()=>setKit(!catalogOpen));el('kit-more').addEventListener('click',()=>setKit(true));el('kit-close').addEventListener('click',()=>setKit(false));
el('kit-start').addEventListener('click',async()=>{if(loaded&&network.connected){enter();return;}el<HTMLButtonElement>('kit-start').disabled=true;await connect();el<HTMLButtonElement>('kit-start').disabled=false;if(!network.connected)notify(el('join-message').textContent??'Chưa kết nối được');});
el('reels-piece').addEventListener('change',()=>choosePiece(el<HTMLSelectElement>('reels-piece').value));
el('reels-rotate').addEventListener('click',rotatePiece);
el('reels-remove').addEventListener('click',toggleRemove);
el('piece-rotate').addEventListener('click',rotatePiece);el('piece-remove').addEventListener('click',toggleRemove);
document.querySelectorAll<HTMLElement>('[data-piece],[data-quick-piece]').forEach(b=>b.addEventListener('click',()=>choosePiece((b.dataset.piece??b.dataset.quickPiece)!)));
document.querySelectorAll<HTMLElement>('[data-kit-filter]').forEach(b=>b.addEventListener('click',()=>{const filter=b.dataset.kitFilter;document.querySelectorAll('[data-kit-filter]').forEach(t=>t.classList.toggle('selected',t===b));document.querySelectorAll<HTMLElement>('[data-piece]').forEach(t=>t.hidden=filter!=='all'&&t.dataset.category!==filter);}));
el('blueprint-toggle').addEventListener('click',toggleBlueprint);
const showHelp=()=>{sfx.trigger(el('help').hidden?'open':'close');el('help').hidden=!el('help').hidden;};
el('help-button').addEventListener('click',showHelp);el('controls-hint').addEventListener('click',showHelp);el('close-help').addEventListener('click',()=>{el('help').hidden=true;});
document.addEventListener('keydown',e=>{
  if(modalOpen())return;
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if (e.code === 'KeyP' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.isComposing &&
      !(e.target instanceof Element && e.target.closest('input, textarea, [contenteditable="true"]'))) {
    e.preventDefault();
    if (!e.repeat) setReels(!scene.reels);
    return;
  }
  if(settingsOpen&&!scene.reels){if(e.code==='Escape'){e.preventDefault();setSettings(false);}return;}
  if((e.target instanceof Element && e.target.closest('input, select, textarea, [contenteditable="true"]'))||(e.target instanceof HTMLButtonElement&&['Space','Enter'].includes(e.code)))return;
  if (running && e.target instanceof HTMLButtonElement && ['KeyW','KeyA','KeyS','KeyD'].includes(e.code)) {
    scene.renderer.domElement.focus({preventScroll:true});
  }
  if(!e.repeat&&canWorkInGrove()&&(e.code==='KeyJ'||e.code==='KeyR')&&grove.interact(e.code==='KeyJ'?'sweep':'return')){e.preventDefault();return;}
  if(panorama&&!autoWatching&&!overviewControls.hidden&&el('help').hidden&&isOverviewKey(e.code)){
    e.preventDefault();keys.add(e.code);return;
  }
  if(e.code==='KeyQ'&&running){e.preventDefault();if(!e.repeat)requestDash();return;}
  if(e.code==='KeyG'&&!e.repeat){
    if(!instrumentButton.hidden)ringInstrument();
    else if(canListen())el('listen-open').click();
    return;
  }
  if(e.code==='KeyF'&&!e.repeat&&running){e.preventDefault();if(canWorkInGrove()&&grove.interact())return;if(!gateButton.hidden)gateButton.click();else if(!parkButton.hidden)playAtPark();else rideControls.interact();return;}
  if (!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&(e.code==='KeyM'||e.code==='KeyT')){
    e.preventDefault();openLibrary(e.code==='KeyM'?'projects':'tools');return;
  }
  if (scene.reels && (e.code === 'KeyE' || e.code === 'KeyH')) return;
  if((autoWatching || (scene.reels && !running && loaded && network.connected)) && ['KeyW','KeyA','KeyS','KeyD','Space'].includes(e.code)) {
    enter();
  }
  if(e.code==='Escape'){audioMenu(false);if(autoActive)cancelAssist();}
  if(workshopMode&&!e.repeat){if(e.code==='KeyE')setKit(!catalogOpen);if(e.code==='KeyR')rotatePiece();if(e.code==='KeyX')toggleRemove();if(/^Digit[1-6]$/.test(e.code))choosePiece(PIECES[Number(e.code.at(-1))-1].id);}
  if((e.code==='ShiftLeft'||e.code==='ShiftRight')&&running)keys.add(e.code);
  if (e.code === 'Space' && !e.repeat && running) keyboardJumpUntil = performance.now() + 100;
  if(['KeyW','KeyA','KeyS','KeyD','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();keys.add(e.code);}
  if(e.code==='KeyB'&&!e.repeat)toggleBlueprint();if(e.code==='KeyV'&&!e.repeat)toggleView();if(e.code==='KeyH'&&!e.repeat)showHelp();if(e.code==='Escape'&&!document.pointerLockElement&&!panorama)pause();
});
document.addEventListener('keyup',e=>keys.delete(e.code));
document.addEventListener('mousemove',e=>{if(!running||(!document.pointerLockElement&&!drag)||(!scene.reels&&canUseTouchControls()))return;turnCamera(e.movementX,e.movementY,.0022);});
scene.renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
const instrumentRay=new THREE.Raycaster(),instrumentBounds=new THREE.Box3(),instrumentCursor=new THREE.Vector2();
function ringAtPointer(e:PointerEvent){
  const nearby=nearbyTempleInstrument(body);
  if(!nearby||!running||ridingId||playingRideId||modalOpen())return false;
  const rect=scene.renderer.domElement.getBoundingClientRect();
  if(document.pointerLockElement)instrumentCursor.set(0,0);
  else instrumentCursor.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
  instrumentRay.setFromCamera(instrumentCursor,scene.camera);
  const at=INSTRUMENTS[nearby],r=nearby==='bell'?.72:.52;
  instrumentBounds.min.set(at.x-r,at.y+(nearby==='bell'?.45:.22),at.z-r);
  instrumentBounds.max.set(at.x+r,at.y+(nearby==='bell'?2.55:1.17),at.z+r);
  if(!instrumentRay.ray.intersectsBox(instrumentBounds))return false;
  ringInstrument();return true;
}
let touchInstrument:{id:number;x:number;y:number}|undefined;
scene.renderer.domElement.addEventListener('pointerup',e=>{
  if(touchInstrument?.id!==e.pointerId)return;
  if(Math.hypot(e.clientX-touchInstrument.x,e.clientY-touchInstrument.y)<9)ringAtPointer(e);
  touchInstrument=undefined;
});
scene.renderer.domElement.addEventListener('pointercancel',()=>{touchInstrument=undefined;});
scene.renderer.domElement.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='mouse'){
    if(nearbyTempleInstrument(body))touchInstrument={id:e.pointerId,x:e.clientX,y:e.clientY};
    return;
  }
  if(e.button===0&&ringAtPointer(e))return;
  if(!scene.reels&&canUseTouchControls())return;
  if (scene.reels && reelsHUD && autoWatching && e.button===2)enter();
  if(e.button===2){drag=running;return;}if(e.button===0)buildAtAim();
});
// Local Wi-Fi play can run outside a secure context where randomUUID is unavailable.
function placementId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-');
}
function buildAtAim() {
  if(canWorkInGrove()&&grove.interact('sweep'))return;
  if (area!=='build'||!running || ridingId || playingRideId || !network.connected || modalOpen() || settingsOpen || catalogOpen || !el('help').hidden || !el('audio-popover').hidden) return;
  const room=network.room!;
  const practice=()=>{
    builder(room.sessionId).practice(network.selectedTool);
    react(room.sessionId,'annoyed');
    network.practice();
    sfx.trigger('swing',undefined,1,0,network.selectedTool);
  };
  if(workshopMode){
    if(!canBuild){practice();return;}
    if(removeMode&&removeTarget)room.send('piece-remove',{id:removeTarget.id});
    else if(pieceTarget){
      builder(room.sessionId).prepare({...pieceSite(pieceTarget),tool:network.selectedTool});
      room.send('piece-place',{...pieceTarget,requestId:placementId()});
    }
    el('save-status').textContent='Đang lưu…';
    return;
  }
  if(target&&canBuild){builder(room.sessionId).prepare({...blockSite(target,scene.ghosts.get(key(target.x,target.y,target.z))!),tool:network.selectedTool});room.send('place',{...target,requestId:placementId()});el('save-status').textContent='Đang lưu…';}
  else {practice();if(target)notify('Hãy đến gần hơn và chọn ô có điểm tựa.');}
}
document.addEventListener('mouseup',()=>{drag=false;});
document.addEventListener('click',e=>{const b=(e.target as Element)?.closest('button');if(b&&!b.hasAttribute('data-expression')&&!['touch-jump','touch-build','touch-pause','sound-toggle','voice-preview','auto-build','piece-rotate','kit-toggle','kit-close','help-button','controls-hint','blueprint-toggle','view-toggle','ring-instrument'].includes(b.id))sfx.trigger(b.id==='kit-close'||b.id==='close-help'?'close':b.id==='kit-toggle'||b.id==='help-button'?'open':'select');});
document.addEventListener('visibilitychange',()=>{if(document.hidden){builders.clear();chant.clear();sfx.stop();rideAudio.stop();}});
const buildRay=new THREE.Ray(),playerEye=new THREE.Vector3();let last=performance.now();
function frame(now:number) {
  const dt=Math.min((now-last)/1000,.1);last=now;const time=now/1000;
  refreshTouchHUD();
  if(sutra.dialog.open)sutra.setChantSpeaking(chant.speaking);
  if (scene.reels) refreshReelsPlay();
  // A ready snapshot may arrive just before Colyseus decodes its initial schema.
  // Keep rendering the scene while waiting instead of stopping the frame loop.
  refreshExploration();
  refreshDash(now);
  if(!overviewControls.hidden&&!modalOpen()&&!settingsOpen&&el('help').hidden)scene.overviewInput.keys(keys,dt);
  if(joined&&loaded&&network.room?.state?.players) {
    if(ridingId&&running){
      rideLook=THREE.MathUtils.clamp(rideLook+(Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight')))*dt,-Math.PI,Math.PI);
      rideTilt=THREE.MathUtils.clamp(rideTilt+(Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown')))*dt,-.65,.6);
    }else if(running){yaw+=(Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight')))*dt;pitch=Math.max(-1.5,Math.min(1.5,pitch+(Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown')))*dt));yaw=((yaw+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;}
    const axes = running ? travel.update(
      Number(keys.has('KeyW')) - Number(keys.has('KeyS')) + touch.forward,
      Number(keys.has('KeyD')) - Number(keys.has('KeyA')) + touch.strafe, dt
    ) : { forward: 0, strafe: 0 };
    const session=network.room.sessionId, players=network.room.state.players, fleet=network.room.state.vehicles;
    const me=players.get(session),attractions=network.room.state.playRides;
    if(me&&(shownRecitations!==me.score+me.recitations||shownSpent!==me.meritSpent)){
      shownRecitations=me.score+me.recitations;shownSpent=me.meritSpent;
      const balance=meritBalance(me.score,me.recitations,me.meritSpent);
      const summary=balance.available+' âm đức';
      if(meritBadge.textContent!==summary)meritBadge.textContent=summary;
      const detail=balance.recitations+' niệm · '+summary+' còn lại · '+balance.spent+' dương đức đã dùng';
      if(walletSummary.textContent!==detail)walletSummary.textContent=detail;
    }
    grove.update(canWorkInGrove(),{x:body.x,y:body.y,z:body.z,yaw},!!me?.broom,session,me?.recitations??0,now,!canUseTouchControls());
    if(attractions)scene.syncPlayRides(attractions.values(),dt);
    const playId=me?.playRideId??'';
    const playingAt=playId?scene.playRiderPose(playId):undefined;
    if(playId!==playingRideId){
      if(playId)react(session,'laugh');
      if(playId.startsWith('slide'))rideAudio.play('slide-glide',.38,.8);
      else sfx.trigger(playId?'mount':'land');
      playingRideId=playId;motion.reset();document.body.classList.toggle('park-riding',!!playId);
    }
    if(fleet)scene.vehicles.update(fleet.values(),dt);
    const ride=me?.vehicleId?scene.vehicles.pose(me.vehicleId):undefined;
    if(ridingId!==(ride?.id??'')){
      const vehicle=ride??scene.vehicles.pose(ridingId);
      if(vehicle?.kind==='car')rideAudio.play('car-door',.44,ride?.94:1.04);
      else if(vehicle)sfx.trigger('mount');
      ridingId=ride?.id??'';rideLook=0;rideTilt=0;motion.reset();scene.rideCamera.reset();
      document.body.classList.toggle('riding',!!ride);
      el('touch-jump').querySelector('span')!.textContent=ride?'Phanh':'Nhảy / Leo';
      if(ride){sprintToggle=false;el('touch-sprint').setAttribute('aria-pressed','false');}
    }
    const pedal=running&&(touch.jump||keys.has('Space')||now<keyboardJumpUntil);
    const input={...axes,yaw,pitch,jump:pedal,sprint:running&&(sprintToggle||keys.has('ShiftLeft')||keys.has('ShiftRight')),seq:++seq};
    if((!running||ride||playingAt)&&me)Object.assign(body,{x:me.x,y:me.y,z:me.z,vy:me.vy,grounded:me.grounded});
    const visual=playingAt??(ride?{...vehicleSeat(ride),yaw:ride.yaw,pitch:0,vy:0,grounded:true,building:false}
      :running?{...motion.advance(input,dt,scene.voxels,b=>{
        if(scene.workshop.state.collides(b)||(area==='visit'&&groveBlocksWalker(b)))return true;
        if(fleet)for(const v of fleet.values())if(vehicleBlocksBody(v,b))return true;
        return false;
      }),yaw,pitch,building:!!me?.building}
      :tracks.get(session)?.sample(now)??{...body,yaw:me?.yaw??yaw,pitch:me?.pitch??pitch,building:!!me?.building});
    if(fleet)rideControls.update(fleet.values(),body,ridingId,running&&!playingRideId&&!panorama&&!modalOpen(),canUseTouchControls());
    const park=running&&!ride&&!playId&&!modalOpen()&&attractions?nearbyPlayRide(body,scene.voxels,attractions.values()):undefined;
    availablePlayRide=park?.id??'';
    parkButton.hidden=!running||modalOpen()||(!park&&!playId);
    if(!parkButton.hidden){
      const label=(playId?'Rời trò chơi':park?.kind==='swing'?'Chơi xích đu':'Trượt xuống')+(canUseTouchControls()?'':' · F');
      if(parkButton.textContent!==label)parkButton.textContent=label;
    }
    playGarden.update(running&&!ride&&!playingAt&&!panorama?body:undefined,scene.voxels);
    let audible=running?ride:undefined,volume=1,pan=0;
    if(!audible&&running&&fleet){
      let range=19;
      for(const other of fleet.values()){
        if(!other.rider||other.rider===session)continue;
        const d=Math.hypot(other.x-body.x,other.z-body.z);
        if(d>=range)continue;
        range=d;audible=scene.vehicles.pose(other.id);volume=.55*(1-d/19);
        pan=Math.sin(Math.atan2(other.x-body.x,body.z-other.z)-yaw);
      }
    }
    rideAudio.environment(running,area==='visit'&&Math.hypot(body.x-BANYAN_TREE.x,body.z-BANYAN_TREE.z)<18,playId.startsWith('swing')?attractions?.get(playId)?.elapsed:undefined);
    rideAudio.update(audible,axes.forward,pedal,!!ride,dt,volume,pan,audible?grassContact(audible,scene.voxels):0);
    const floorMaterial=scene.workshop.state.voxels.get(key(Math.floor(body.x/UNIT),Math.floor((body.y-.06)/UNIT),Math.floor(body.z/UNIT)))??scene.voxels.get(key(Math.floor(body.x),Math.floor(body.y-.06),Math.floor(body.z)))??1;
    sfx.movement(visual,!ride&&!playingAt&&(running||autoActive),floorMaterial);
    acc+=dt;
    if(acc>=1/30){
      acc%=1/30;
      if(ride)network.room.send('vehicle-drive',{seq:input.seq,throttle:axes.forward,steer:axes.strafe,brake:pedal||!running});
      else if(network.connected&&!autoWatching&&!playId)network.room.send('input',input);
    }
    const preparing=autoWatching && autoPhase==='building';
    const site=preparing && assistTarget ? blockSite(assistTarget,scene.world.blueprint.get(key(assistTarget.x,assistTarget.y,assistTarget.z))??3) : undefined;
    const ownWork=builder(session).update(dt,autoWatching ? preparing : visual.building,site,network.selectedTool);
    ownWork.emptyHands=area==='visit';
    grove.hands(session,!!me?.broom,ownWork,now);
    if(ride&&!panorama)scene.followRide(ride,rideLook,rideTilt,dt);
    else if(playingAt&&!panorama)scene.followPlayer(visual,yaw,pitch,dt,false,undefined,false,true);
    else if(autoWatching){
      const atWork=preparing||autoPhase==='finishing'||autoPhase==='done';
      const framing=assistCamera.follow(visual,assistTarget,atWork,perspective==='first',dt);
      scene.followPlayer(framing,assistCamera.yaw,assistCamera.pitch,dt,preparing,ownWork,true);
    }else if(!panorama)scene.followPlayer(visual,yaw,pitch,dt,visual.building,ownWork);
    const visible=new Set<string>();
    network.room.state.players.forEach((p,id)=>{
      const own=id===session;
      const mount=p.vehicleId?scene.vehicles.pose(p.vehicleId):undefined;
      const parkPose=p.playRideId?scene.playRiderPose(p.playRideId):undefined;
      const pose=parkPose??(mount?{...vehicleSeat(mount),yaw:mount.yaw,pitch:0,building:false,grounded:true}:own?visual:tracks.get(id)?.sample(now)??p);
      const work=own?ownWork:builder(id).update(dt,pose.building,undefined,readTool(p.tool));
      if(!own){
        work.emptyHands=area==='visit';grove.hands(id,p.broom,work,now);
        const dx=pose.x-body.x,dz=pose.z-body.z,range=Math.hypot(dx,dz,pose.y-body.y);
        const audible=running&&!mount&&!parkPose&&range<11;
        const floor=audible?scene.voxels.get(key(Math.floor(pose.x),Math.floor(pose.y-.08),Math.floor(pose.z)))??1:1;
        sfx.movement(p,audible,floor,id,.56*Math.max(0,1-range/11),Math.max(-1,Math.min(1,(dx*Math.cos(yaw)-dz*Math.sin(yaw))/7)));
      }
      visible.add(id);scene.avatar(id,p.name,pose,pose.yaw,pose.building,own,pose.grounded,pose.pitch,work,mount,attractions?.get(p.playRideId)?.kind,own?network.selectedOutfit:p.outfit);
    });
    for(const id of scene.avatars.keys())if(!visible.has(id)){scene.removeAvatar(id);sfx.forgetWalker(id);}
    playerEye.set(body.x,body.y+EYE_HEIGHT,body.z);
    scene.playerView.buildRay(scene.camera,playerEye,buildRay);
    const aimReach=BUILD_REACH+buildRay.origin.distanceTo(playerEye);
    const screenControls = canUseTouchControls();
    if(workshopMode){
      scene.target(null);const state=scene.workshop.state;
      const hit=running&&!ride&&!playId?fineRay(buildRay.origin,buildRay.direction,aimReach,(x,y,z)=>state.solid(x,y,z,scene.voxels)):null;
      removeTarget=hit?state.pieces.get(state.cells.get(key(hit.x,hit.y,hit.z))??'')??null:null;
      pieceTarget=hit?attachPiece(hit,selectedPiece,rotation):null;
      const error=removeMode?(removeTarget?(removeTarget.playerId===network.guest?.id?state.removalError(removeTarget,body,scene.voxels):'FORBIDDEN'):'NOT_FOUND'):(pieceTarget?state.placementError(pieceTarget,body,scene.voxels,[body,...Array.from(network.room?.state.players.values()??[])]):'REACH');
      canBuild=!!hit&&!error;scene.workshop.preview(removeMode?removeTarget:pieceTarget,!error,removeMode);
      el('target-hint').textContent=!running?'':removeMode?(canBuild?(screenControls?'Chạm Gỡ · −1 điểm':'Nhấp để gỡ của bạn · −1 điểm'):ERRORS[error!]):canBuild?`${PIECE_MAP.get(selectedPiece)!.name} · ${screenControls?'Chạm Xây':'Nhấp để đặt · R xoay'}`:(ERRORS[error!]??'Đến gần sân xưởng');
    }else{
    scene.workshop.preview(null);
    const hit=area==='build'&&running&&!ride&&!playId&&scene.blueprint.group.visible?raycast(buildRay.origin,buildRay.direction,aimReach,(x,y,z)=>scene.voxels.has(key(x,y,z))||(scene.ghosts.has(key(x,y,z))&&scene.world.owners.get(key(x,y,z))===selectedProject)):null;
    target=hit&&scene.ghosts.has(key(hit.x,hit.y,hit.z))?{x:hit.x,y:hit.y,z:hit.z}:null;
    const targetError=target?placementError(target,body,scene.world,scene.voxels,[body,...Array.from(network.room?.state.players.values()??[])]):null;
    canBuild=!!target&&!targetError;
    scene.target(target,canBuild);
    el('target-hint').textContent=target?(canBuild?(screenControls?'Chạm Xây · Góp một viên gạch':'Nhấp chuột · Góp một viên gạch'):ERRORS[targetError!]):'';
    el('material-name').textContent=target?(MATERIAL_NAMES[scene.ghosts.get(key(target.x,target.y,target.z))!]??'Theo thiết kế'):'Theo bản thiết kế';
    }
    uiAcc+=dt;
    if (uiAcc > .5) {
      uiAcc = 0;
      const players = network.room?.state.players;
      el('online-count').textContent = String(players?.size ?? 0);
      const list = el('players-list');
      list.replaceChildren();
      players?.forEach((player,id) => {
        const row = document.createElement('div');
        row.className = 'player-row';
        const avatar = document.createElement('span');
        avatar.className = 'player-initial';
        avatar.textContent = player.name.charAt(0);
        const name = document.createElement('span');
        name.textContent = player.name + (id === network.room?.sessionId ? ' (bạn)' : '');
        row.append(avatar,name);
        list.append(row);
      });
      if (network.connected) el('connection').lastChild!.textContent = ` Trực tuyến · ${network.ping || '—'} ms`;
      const detail = el('place-detail');
      if (autoWatching) detail.textContent = autoActive ? 'Tự Động · Đang xây liên tục' : 'Tự Động · Đã dừng';
      else if (area === 'build' && body.y > 7) detail.textContent = 'Trên giàn giáo · Cẩn thận bước chân';
      else if(area==='visit'&&!el('grove-panel').hidden)detail.textContent='Sân đa công quả · Quét lá cùng nhau';
      else if (preferences.touchLayout) detail.textContent = 'Cần trái để đi · Vuốt để nhìn quanh';
      else detail.textContent = area === 'build' ? 'WASD đi lại · Space nhảy / leo · B bản thiết kế' : 'WASD di chuyển · Shift chạy · Space nhảy / leo';
    }
  }
  wardrobe.draw(scene.renderer,network.selectedOutfit);
  scene.render(dt,time);requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
