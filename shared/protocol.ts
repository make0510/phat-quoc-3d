import type { ToolId } from './tools.js';
import type { TempleInstrument } from './temple-interior.js';
import type { GameArea } from './areas.js';
import type { Block } from './world.js';
import type { Piece } from './workshop.js';
import { PROJECTS, type ProjectId } from './architecture.js';
import type { Publication } from './publication.js';
export type Station='temple'|'workshop'|'parking'|'meditation-garden'|'sanctuary'|'banyan-grove'|ProjectId;
export const SANCTUARY_ARRIVAL={x:.5,y:5.001,z:4.5,yaw:0,pitch:-.02};
export const isStation=(value:unknown):value is Station=>value==='temple'||value==='workshop'||value==='parking'||value==='meditation-garden'||value==='sanctuary'||value==='banyan-grove'||PROJECTS.some(project=>project.id===value);
export type PlaceRequest={requestId:string;x:number;y:number;z:number};
export type BuildEvent={actorSession?:string;tool?:ToolId;block:Block;revision:number;playerId:string;name:string;score:number;placementId:string;requestId:string;automatic?:boolean;project?:ProjectId};
export type RingEvent={actorSession:string;instrument:TempleInstrument;x:number;y:number;z:number};
export type PracticeEvent={actorSession:string;tool:ToolId};
export const PRACTICE_INTERVAL_MS=180;
export type UndoEvent={block:Block;revision:number;playerId:string;score:number;placementId:string};
export type Snapshot={publications?:Publication[];area?:GameArea;blocks:Block[];pieces:Piece[];revision:number;built:number;total:number;seeded:number;score:number;recitations:number;serverTime:number;playerId:string};
export const ERRORS:Record<string,string>={
  GROVE_VISIT:'Hãy ghé Sân đa công quả trong khu Tham Quan.', GROVE_RACK:'Hãy đến gần giá chổi để lấy hoặc trả dụng cụ.',
  GROVE_BROOM:'Hãy lấy chổi và hót rác ở giá dụng cụ.', GROVE_GROUND:'Đứng trên sân để quét lá.',
  GROVE_FULL:'Hót đã đầy. Hãy mang lá đến xọt tre.', GROVE_BIN:'Hãy đến gần xọt tre để đổ lá.',
  GROVE_EMPTY:'Hót còn trống. Hãy quét lá đã rơi xuống sân.', GROVE_SAVE:'Chưa lưu được số niệm. Lá trong hót vẫn còn, bạn có thể đổ lại.',
  GROVE_WAIT:'Chờ kết thúc động tác rồi tiếp tục nhé.', GROVE_BUSY:'Đang ghi nhận lá trong xọt.',
  NOT_PUBLIC:'Công trình này đang chờ mở cửa trong khu Tham Quan.',
  ARRIVAL_BLOCKED:'Lối vào đang bị chắn. Hãy chọn một địa điểm khác.',
  VISIT_ONLY:'Hãy vào Công Trình để đặt gạch hoặc dùng dụng cụ.',
  PLAY_NEAR:'Hãy đến sát ghế đu hoặc lên sàn đầu cầu trượt.', PLAY_BUILD:'Thiết bị này còn thiếu bộ phận. Hãy cùng xây cho hoàn thiện.',
  PLAY_INACTIVE:'Bạn đang ở ngoài thiết bị chơi.',
  RIDING:'Hãy xuống xe để tiếp tục xây chùa.', RIDE_REQUIRED:'Bạn đang đi bộ.', RIDE_NEAR:'Hãy đến gần xe hơn.',
  RIDE_TAKEN:'Xe đang có người lái.', RIDE_EXIT:'Chưa có chỗ xuống an toàn. Hãy đỗ ở nơi rộng hơn.',
  INVALID:'Yêu cầu không hợp lệ.', RATE_LIMIT:'Xin chậm lại một chút.', OCCUPIED:'Ô này đã được xây.',
  BLUEPRINT:'Hãy chọn một ô trong bản thiết kế.', REACH:'Hãy đến gần ô này hơn.',
  BLOCKED:'Có vật cản trước ô này.', SUPPORT:'Hãy xây ô có điểm tựa trước.',
  PLAYER:'Có người đang đứng ở vị trí này.', DATABASE:'Chưa lưu được gạch. Vui lòng thử lại.',
  REPLAY:'Yêu cầu này đã được xử lý.', BUSY:'Máy chủ đang xử lý. Vui lòng thử lại.',
  ZONE:'Đặt cấu kiện trong sân xưởng kẻ ô.', LIMIT:'Xưởng đã đạt giới hạn 2.500 cấu kiện.',
  FORBIDDEN:'Bạn chỉ có thể gỡ cấu kiện do mình đặt.', NOT_FOUND:'Cấu kiện không còn ở đây.', ALREADY_UNDONE:'Cấu kiện đã được gỡ.',
};
