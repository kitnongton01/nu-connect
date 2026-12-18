import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { AvatarConfig } from '../src/types';
import { createRealtimeAdapter, MockRealtimeAdapter, POSITION_THROTTLE_MS, SupabaseRealtimeAdapter, type LocalRealtimePlayer, type RealtimeStateHandlers } from '../src/services/realtimeAdapter';

const avatar:AvatarConfig={presetId:'momo',enabledLayerIds:['hair','face'],flipped:false,walkBounce:false};
const local:LocalRealtimePlayer={playerId:'local',nickname:'Momo',avatarConfig:avatar,roomId:'nu_plaza',pos:{x:100,y:200},moving:false,updatedAt:1};
const remote:LocalRealtimePlayer={playerId:'remote',nickname:'Pao',avatarConfig:avatar,roomId:'nu_plaza',pos:{x:300,y:400},moving:true,updatedAt:2};

class ChannelFake {
  events=new Map<string,(value:any)=>void>();
  packets:Array<{type:string;event:string;payload:any}>=[];
  tracked:unknown[]=[];
  states:Record<string,unknown[]>={};
  on(kind:string,filter:{event:string},callback:(value:any)=>void){this.events.set(`${kind}:${filter.event}`,callback);return this;}
  subscribe(callback?:(status:string)=>void){callback?.('SUBSCRIBED');return this;}
  track(value:unknown){this.tracked.push(value);return Promise.resolve('ok');}
  send(packet:{type:string;event:string;payload:any}){this.packets.push(packet);return Promise.resolve('ok');}
  presenceState(){return this.states;}
  emit(kind:string,event:string,payload:any={}){this.events.get(`${kind}:${event}`)?.(payload);}
}

function setup(){
 const channel=new ChannelFake();
 const client={channel:vi.fn(()=>channel),removeChannel:vi.fn(()=>Promise.resolve('ok'))} as unknown as SupabaseClient;
 const received={chat:[] as any[],players:[] as any[],positions:[] as any[],rooms:[] as any[],reactions:[] as any[]};
 const handlers:RealtimeStateHandlers={onChatMessage:m=>received.chat.push(m),onPlayerPosition:(id,pos)=>received.positions.push({id,pos}),onPlayersChange:p=>received.players.push(p),onRemoteRoomChange:(name,room)=>received.rooms.push({name,room}),onRemoteReaction:(id,emoji)=>received.reactions.push({id,emoji})};
 const adapter=new SupabaseRealtimeAdapter(client);adapter.connect(handlers,local);
 return {adapter,channel,client,received};
}
afterEach(()=>vi.useRealTimers());

describe('SupabaseRealtimeAdapter',()=>{
 it('tracks self, syncs joins, and removes players on presence leave',()=>{
  const {adapter,channel,received,client}=setup();
  expect(client.channel).toHaveBeenCalledWith('nu-connect-campus',expect.objectContaining({config:expect.objectContaining({presence:{key:'local'}})}));
  expect(channel.tracked).toEqual([local]);
  channel.states={remote:[remote]};channel.emit('presence','sync');
  expect(received.players.at(-1)).toEqual([expect.objectContaining({playerId:'remote',nickname:'Pao'})]);
  channel.states={};channel.emit('presence','leave');
  expect(received.players.at(-1)).toEqual([]);
  adapter.disconnect();expect(client.removeChannel).toHaveBeenCalledWith(channel);
 });

 it('throttles positions and broadcasts only the latest point within the interval',()=>{
  vi.useFakeTimers();const {adapter,channel}=setup();
  adapter.broadcastPosition('local',{x:100,y:200},'nu_plaza',true);
  expect(channel.packets.filter(p=>p.event==='position')).toHaveLength(1);
  vi.advanceTimersByTime(35);
  adapter.broadcastPosition('local',{x:118,y:200},'nu_plaza',true);
  vi.advanceTimersByTime(55);
  adapter.broadcastPosition('local',{x:135,y:204},'nu_plaza',true);
  vi.advanceTimersByTime(POSITION_THROTTLE_MS-80);
  const positions=channel.packets.filter(p=>p.event==='position');
  expect(positions).toHaveLength(2);
  expect(positions[1]!.payload.pos).toEqual({x:135,y:204});
  expect(positions[1]!.payload.moving).toBe(true);
  adapter.disconnect();
 });

 it('broadcasts chat, room switches and reactions and receives remote packets',()=>{
  const {adapter,channel,received}=setup();
  adapter.sendChatMessage('local','Momo','  hello  ','nu_plaza');
  adapter.broadcastRoomSwitch('Momo','library_study');
  adapter.broadcastReaction('local','✨');
  expect(channel.packets.map(packet=>packet.event)).toEqual(['chat','room_switch','reaction']);
  expect(received.chat[0]).toMatchObject({senderName:'Momo',text:'hello',roomId:'nu_plaza'});
  channel.emit('broadcast','chat',{payload:{id:'m1',senderId:'remote',senderName:'Pao',text:'hi',timestamp:3,roomId:'nu_plaza'}});
  channel.emit('broadcast','room_switch',{payload:{senderName:'Pao',roomId:'thapho_cafe'}});
  channel.emit('broadcast','reaction',{payload:{actorId:'remote',emoji:'💛'}});
  expect(received.chat.at(-1)).toMatchObject({isMock:false,text:'hi'});
  expect(received.rooms).toEqual([{name:'Pao',room:'thapho_cafe'}]);
  expect(received.reactions).toEqual([{id:'remote',emoji:'💛'}]);
  adapter.disconnect();
 });

 it('falls back to MockRealtimeAdapter when Supabase is unavailable',()=>{
  expect(createRealtimeAdapter(null)).toBeInstanceOf(MockRealtimeAdapter);
  expect(createRealtimeAdapter(null).mode).toBe('mock');
 });
});
