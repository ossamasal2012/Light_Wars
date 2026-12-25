import React, {useEffect, useState} from 'react';
import {ArrowLeft, Check, Copy, Play, RefreshCw, Settings2, Shield, Users} from 'lucide-react';
import type {BlasterLoadout, RoomState} from '../game/types';
import type {PublicRoomSummary} from '../services/multiplayerClient';
import {computeBlasterStats} from '../game/blasters';
import {
  multiplayerClient,
  resolveDefaultWsUrl,
  type ServerEvent,
} from '../services/multiplayerClient';

interface MultiplayerLobbyProps {
  callsign: string;
  loadout: BlasterLoadout;
  roomState: RoomState | null;
  localPlayerId: string | null;
  onChangeCallsign: (name: string) => void;
  onRoomState: (room: RoomState | null) => void;
  onSetLocalPlayerId: (id: string | null) => void;
  onBack: () => void;
}

export const MultiplayerLobby: React.FC<MultiplayerLobbyProps> = ({
  callsign,
  loadout,
  roomState,
  localPlayerId,
  onChangeCallsign,
  onRoomState,
  onSetLocalPlayerId,
  onBack,
}) => {
  const [connected, setConnected] = useState(multiplayerClient.connected);
  const [connecting, setConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase();
  });
  const [createMode, setCreateMode] = useState<'ffa' | 'teams'>('ffa');
  const [copied, setCopied] = useState(false);
  const [availableRooms, setAvailableRooms] = useState<PublicRoomSummary[]>([]);
  const [roomSearch, setRoomSearch] = useState('');
  const [showServerCfg, setShowServerCfg] = useState(false);
  const [serverUrl, setServerUrl] = useState(resolveDefaultWsUrl);

  const stats = computeBlasterStats(loadout);

  useEffect(() => {
    const unsubStatus = multiplayerClient.onStatus((c) => setConnected(c));
    const unsubEvents = multiplayerClient.onEvent((ev: ServerEvent) => {
      if (ev.type === 'session:welcome') {
        onSetLocalPlayerId(ev.playerId);
      } else if (ev.type === 'room:list') {
        setAvailableRooms(ev.rooms);
      } else if (ev.type === 'room:state') {
        setErrorMsg(null);
        onRoomState(ev.room);
      } else if (ev.type === 'room:error') {
        setErrorMsg(ev.message);
      } else if (ev.type === 'room:left') {
        onRoomState(null);
      }
    });

    if (!multiplayerClient.connected) {
      setConnecting(true);
      multiplayerClient
        .connect(serverUrl)
        .then(() => {
          onSetLocalPlayerId(multiplayerClient.playerId);
          setErrorMsg(null);
          multiplayerClient.send({type: 'room:list'});
        })
        .catch(() => {
          setErrorMsg('Unable to reach multiplayer server. Check URL or connection.');
        })
        .finally(() => setConnecting(false));
    } else {
      multiplayerClient.send({type: 'room:list'});
    }

    return () => {
      unsubStatus();
      unsubEvents();
    };
  }, []);

  const handleReconnect = () => {
    localStorage.setItem('lw_server_ws', serverUrl);
    multiplayerClient.disconnect();
    setConnecting(true);
    setErrorMsg(null);
    multiplayerClient
      .connect(serverUrl)
      .then(() => {
        onSetLocalPlayerId(multiplayerClient.playerId);
        multiplayerClient.send({type: 'room:list'});
      })
      .catch(() => setErrorMsg('Connection failed for that WebSocket URL.'))
      .finally(() => setConnecting(false));
  };

  const handleCreateRoom = () => {
    if (!connected) return;
    setErrorMsg(null);
    multiplayerClient.send({
      type: 'room:create',
      mode: createMode,
      callsign,
      chassisId: loadout.chassisId,
      beamColorHex: stats.beamColorHex,
    });
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned || !connected) return;
    setErrorMsg(null);
    multiplayerClient.send({
      type: 'room:join',
      code: cleaned,
      callsign,
      chassisId: loadout.chassisId,
      beamColorHex: stats.beamColorHex,
    });
  };

  const copyInvite = () => {
    if (!roomState) return;
    const inviteUrl = new URL(window.location.href);
    inviteUrl.searchParams.set('room', roomState.code);
    const shareUrl = inviteUrl.toString();
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const localPlayer = roomState?.players.find((p) => p.id === localPlayerId);
  const filteredRooms = availableRooms.filter((room) =>
    room.code.includes(roomSearch.trim().toUpperCase()),
  );

  const joinPublicRoom = (code: string) => {
    if (!connected) return;
    setJoinCode(code);
    setErrorMsg(null);
    multiplayerClient.send({
      type: 'room:join',
      code,
      callsign,
      chassisId: loadout.chassisId,
      beamColorHex: stats.beamColorHex,
    });
  };

  return (
    <div className="w-full h-full bg-[#070B12] text-slate-100 overflow-y-auto p-5 sm:p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (roomState) multiplayerClient.send({type: 'room:leave'});
                onRoomState(null);
                onBack();
              }}
              aria-label="Back to Title"
              className="w-10 h-10 rounded-lg border border-slate-700 bg-[#0E1522] flex items-center justify-center hover:border-cyan-500"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="font-display text-2xl font-bold text-white">MULTIPLAYER AR LOBBY</h1>
              <p className="text-xs text-slate-400">
                {connected
                  ? 'Real-time WebSocket match server connected'
                  : connecting
                    ? 'Connecting to match server...'
                    : 'Disconnected from match server'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowServerCfg((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0E1522] px-3 py-2 text-xs font-medium text-slate-300 hover:border-cyan-500"
          >
            <Settings2 className="w-4 h-4 text-cyan-400" />
            Server URL
          </button>
        </div>

        {showServerCfg && (
          <div className="mt-4 rounded-xl border border-slate-700 bg-[#0E1522] p-4">
            <label htmlFor="ws-server-url" className="block text-xs font-semibold text-slate-300 mb-1.5">
              WebSocket Match Server URL (Website Multiplayer)
            </label>
            <div className="flex gap-2">
              <input
                id="ws-server-url"
                type="text"
                value={serverUrl}
                onChange={(e) => setServerUrl(e.target.value)}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono-num text-xs text-slate-100 focus:border-cyan-500 outline-none"
              />
              <button
                type="button"
                onClick={handleReconnect}
                className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Connect
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 rounded-lg border border-rose-500/60 bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
            {errorMsg}
          </div>
        )}

        {!roomState ? (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Create Room Panel */}
            <div className="rounded-xl border border-slate-800 bg-[#0E1522] p-6">
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-cyan-400" />
                HOST PRIVATE ARENA
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Create a room code and share it with friends nearby or online.
              </p>

              <div className="mt-4">
                <label htmlFor="player-callsign" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Your Callsign
                </label>
                <input
                  id="player-callsign"
                  type="text"
                  maxLength={18}
                  value={callsign}
                  onChange={(e) => onChangeCallsign(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-500 outline-none"
                />
              </div>

              <div className="mt-4">
                <span className="block text-xs font-medium text-slate-300 mb-1.5">Match Format</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCreateMode('ffa')}
                    className={`rounded-lg border px-3 py-2.5 text-xs font-semibold transition ${
                      createMode === 'ffa'
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                    }`}
                  >
                    Free-For-All (Up to 4)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateMode('teams')}
                    className={`rounded-lg border px-3 py-2.5 text-xs font-semibold transition ${
                      createMode === 'teams'
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                    }`}
                  >
                    Teams 3v3 (Up to 6)
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={!connected}
                onClick={handleCreateRoom}
                className="mt-6 w-full rounded-lg bg-cyan-500 py-3 font-display text-sm font-bold tracking-wider text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
              >
                CREATE ROOM CODE
              </button>
            </div>

            {/* Join Room Panel */}
            <form
              onSubmit={handleJoinRoom}
              className="rounded-xl border border-slate-800 bg-[#0E1522] p-6 flex flex-col justify-between"
            >
              <div>
                <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                  <Shield className="w-5 h-5 text-amber-400" />
                  JOIN FRIEND&apos;S ROOM
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Enter the 6-character code shared by the match host.
                </p>

                <div className="mt-5">
                  <label htmlFor="join-room-code" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Room Code
                  </label>
                  <input
                    id="join-room-code"
                    type="text"
                    placeholder="LW492A"
                    maxLength={8}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 font-mono-num text-xl font-bold tracking-widest text-cyan-300 uppercase focus:border-cyan-500 outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={!connected || joinCode.trim().length < 4}
                className="mt-6 w-full rounded-lg border border-amber-400/60 bg-amber-500/20 py-3 font-display text-sm font-bold tracking-wider text-amber-200 hover:bg-amber-500/30 disabled:opacity-40"
              >
                JOIN ARENA
              </button>
            </form>
          </div>

          {/* Live public room browser */}
          <div className="mt-6 rounded-xl border border-slate-800 bg-[#0E1522] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-emerald-400" />
                  OPEN ONLINE ROOMS
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Browse rooms that are waiting for players and join with one tap.
                </p>
              </div>
              <button
                type="button"
                onClick={() => multiplayerClient.send({type: 'room:list'})}
                disabled={!connected}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500 disabled:opacity-40"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh rooms
              </button>
            </div>

            <input
              type="text"
              value={roomSearch}
              onChange={(e) => setRoomSearch(e.target.value.toUpperCase())}
              placeholder="Search by room code..."
              aria-label="Search open rooms by code"
              className="mt-4 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 font-mono-num text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 outline-none"
            />

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredRooms.map((room) => (
                <div
                  key={room.code}
                  className="rounded-lg border border-slate-800 bg-slate-950/75 p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-mono-num text-lg font-bold tracking-widest text-cyan-300">
                      {room.code}
                    </div>
                    <div className="mt-1 text-xs text-slate-400">
                      {room.mode === 'teams' ? 'Teams' : 'Free-For-All'} · {room.playerCount}/{room.maxPlayers} players
                    </div>
                    <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                      Waiting for players
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!connected || room.playerCount >= room.maxPlayers}
                    onClick={() => joinPublicRoom(room.code)}
                    className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-40"
                  >
                    JOIN
                  </button>
                </div>
              ))}
              {filteredRooms.length === 0 && (
                <div className="sm:col-span-2 rounded-lg border border-dashed border-slate-700 px-4 py-7 text-center text-sm text-slate-400">
                  {availableRooms.length === 0
                    ? 'No open rooms right now. Create one and it will appear here.'
                    : 'No rooms match that code. Try another search.'}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Active Room Roster */
          <div className="mt-6 rounded-xl border border-slate-800 bg-[#0E1522] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800">
              <div>
                <div className="text-xs uppercase tracking-wider text-slate-400">
                  {roomState.mode === 'teams' ? 'Teams 3v3' : 'Free-For-All'} · Target {roomState.targetScore} Tags
                </div>
                <div className="flex items-center gap-3 mt-1">
                  <span
                    data-testid="room-code-display"
                    className="font-mono-num text-3xl font-bold tracking-widest text-cyan-300"
                  >
                    {roomState.code}
                  </span>
                  <button
                    type="button"
                    onClick={copyInvite}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied Link' : 'Copy Invite'}
                  </button>
                </div>
              </div>

              {roomState.status === 'countdown' ? (
                <div className="font-display text-2xl font-bold text-amber-400">
                  STARTING IN {roomState.countdownSec}...
                </div>
              ) : (
                <div className="flex items-center gap-2.5">
                  {roomState.mode === 'teams' && (
                    <button
                      type="button"
                      onClick={() => multiplayerClient.send({type: 'room:switch_team'})}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-cyan-500"
                    >
                      Switch Team
                    </button>
                  )}

                  {localPlayer?.isHost ? (
                    <button
                      type="button"
                      onClick={() => multiplayerClient.send({type: 'room:start'})}
                      className="rounded-lg bg-cyan-500 px-5 py-2.5 font-display text-sm font-bold tracking-wider text-slate-950 hover:bg-cyan-400 inline-flex items-center gap-2"
                    >
                      <Play className="w-4 h-4" />
                      START MATCH
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        multiplayerClient.send({type: 'room:ready', ready: !localPlayer?.ready})
                      }
                      className={`rounded-lg px-5 py-2.5 font-display text-sm font-bold tracking-wider ${
                        localPlayer?.ready
                          ? 'bg-emerald-500 text-slate-950'
                          : 'border border-slate-600 bg-slate-900 text-white'
                      }`}
                    >
                      {localPlayer?.ready ? 'READY' : 'MARK READY'}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Players Grid */}
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {roomState.players.map((p) => (
                <div
                  key={p.id}
                  className="rounded-lg border border-slate-800 bg-slate-950/75 px-4 py-3 flex items-center justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-white">{p.callsign}</span>
                      {p.isHost && (
                        <span className="text-[10px] font-mono-num font-bold text-amber-400">
                          HOST
                        </span>
                      )}
                      {p.id === localPlayerId && (
                        <span className="text-[10px] font-mono-num text-cyan-400">YOU</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {p.team === 'alpha' ? 'Alpha Squad' : p.team === 'bravo' ? 'Bravo Squad' : 'Solo Striker'} ·{' '}
                      {p.chassisId.toUpperCase()}
                    </div>
                  </div>
                  <span
                    className={`font-mono-num text-xs font-bold ${
                      p.ready ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {p.ready ? 'READY' : 'WAITING'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
