import { useState, useEffect, useRef, type ChangeEvent, type FormEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Users } from 'lucide-react';
import { WS_SERVER_EVENTS, type CategoryDto } from '@quizpit/contracts';
import { useAvatarStore, type AvatarType } from '@/shared/store/useAvatarStore';
import { useSessionStore } from '@/shared/store/useSessionStore';
import { useGameStore } from '@/entities/game/model/useGameStore';
import { socketClient } from '@/shared/api/ws/socket.client';
import { PlayerCard } from '@/entities/player/ui/PlayerCard';
import { Loader } from '@/shared/ui/Loader/Loader';
import { useAlertStore } from '@/shared/store/useAlertStore';
import { HomeButton } from '@/shared/ui/HomeButton';
import { apiClient } from '@/shared/api/apiClient';
import { useAchievementsStore } from '@/entities/achievements/model/useAchievementsStore';
import { LobbyJoinCard } from '@/widgets/lobby/ui/LobbyJoinCard';
import { LobbyHeaderCard } from '@/widgets/lobby/ui/LobbyHeaderCard';
import { LobbyBottomBar } from '@/widgets/lobby/ui/LobbyBottomBar';

export function LobbyPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();

  const nameKey = `quizsync_player_name_${code}`;

  const [playerName, setPlayerName] = useState(
    () => localStorage.getItem(nameKey) || '',
  );
  const [hasJoined, setHasJoined] = useState(false);
  const [isVerifying, setIsVerifying] = useState(true);
  const [copied, setCopied] = useState(false);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [isStarting, setIsStarting] = useState(false);

  const [activeEmotes, setActiveEmotes] = useState<
    { id: string; targetId: string; payload: string }[]
  >([]);
  const [activePokes, setActivePokes] = useState<string[]>([]);
  const [isEmoteCooldown, setIsEmoteCooldown] = useState(false);

  const { setRole, initializeDeviceId } = useSessionStore();
  const {
    connect,
    joinRoom,
    checkRoom,
    banPlayer,
    kickPlayer,
    transferHost,
    changeAvatar,
    emitEmote,
    emitPoke,
    startGame,
    players,
    isConnected,
    isHost,
    gameStatus,
    updateCategory,
    destroyRoom,
    categoryName,
    quizDescription,
  } = useGameStore();

  useEffect(() => {
    apiClient
      .get<CategoryDto[]>('/quizzes/categories?hasQuestions=true')
      .then((res) => setCategories(res.data))
      .catch(console.error);
  }, []);

  useEffect(() => {
    const engineWsUrl =
      import.meta.env.VITE_ENGINE_WS_URL || 'http://localhost:3002';
    connect(engineWsUrl);

    const onKicked = () => {
      useGameStore.getState().leaveRoom();
      useAlertStore
        .getState()
        .showAlert('Has sido expulsado de la sala.', 'Expulsado');
      navigate('/');
    };

    const onBanned = () => {
      useGameStore.getState().leaveRoom();
      useAlertStore
        .getState()
        .showAlert('Has sido vetado de esta sala permanentemente.', 'Vetado');
      navigate('/');
    };

    const onPlayerAction = (data: {
      actionType: string;
      targetId: string;
      payload: string;
    }) => {
      if (data.actionType === 'emote') {
        const id = Math.random().toString();
        setActiveEmotes((prev) => [
          ...prev,
          { id, targetId: data.targetId, payload: data.payload },
        ]);
        setTimeout(() => {
          setActiveEmotes((prev) => prev.filter((e) => e.id !== id));
        }, 1000);
      } else if (data.actionType === 'poke') {
        setActivePokes((prev) => [...prev, data.targetId]);
        setTimeout(() => {
          setActivePokes((prev) => prev.filter((id) => id !== data.targetId));
        }, 400);
      }
    };

    socketClient.on(WS_SERVER_EVENTS.YOU_WERE_KICKED, onKicked);
    socketClient.on(WS_SERVER_EVENTS.YOU_WERE_BANNED, onBanned);
    socketClient.on(WS_SERVER_EVENTS.PLAYER_ACTION_RECEIVED, onPlayerAction);

    return () => {
      socketClient.off(WS_SERVER_EVENTS.YOU_WERE_KICKED, onKicked);
      socketClient.off(WS_SERVER_EVENTS.YOU_WERE_BANNED, onBanned);
      socketClient.off(WS_SERVER_EVENTS.PLAYER_ACTION_RECEIVED, onPlayerAction);
    };
  }, [connect, navigate]);

  useEffect(() => {
    if (gameStatus !== 'LOBBY' && hasJoined) {
      navigate(`/game/${code}`);
    }
  }, [gameStatus, hasJoined, code, navigate]);

  useEffect(() => {
    const verifyAndJoin = async () => {
      if (!code || !isConnected) return;

      const deviceId = initializeDeviceId();
      const response = await checkRoom(code, deviceId);

      if (!response || !response.exists) {
        useAlertStore
          .getState()
          .showAlert('La sala no existe o ha sido cerrada.');
        navigate('/');
        return;
      }

      if (response.isBanned) {
        useAlertStore
          .getState()
          .showAlert(
            'Estás vetado de esta sala y no puedes volver a ingresar.',
          );
        navigate('/');
        return;
      }

      const savedName = localStorage.getItem(nameKey);
      if (savedName) {
        let avatarId: string =
          useAvatarStore.getState().selectedAvatar || 'fox';
        if (!avatarId || avatarId === 'random') {
          const keys = ['fox', 'owl', 'bear', 'cat', 'rabbit', 'dog'];
          avatarId = keys[Math.floor(Math.random() * keys.length)];
        }

        const joinRes = await joinRoom(code, savedName, avatarId, deviceId);
        if (joinRes && joinRes.status === 'success') {
          setRole(joinRes.isHost ? 'host' : 'player');
          setHasJoined(true);
        } else {
          localStorage.removeItem(nameKey);
        }
      }
      setIsVerifying(false);
    };

    verifyAndJoin();
  }, [
    code,
    isConnected,
    checkRoom,
    joinRoom,
    navigate,
    initializeDeviceId,
    nameKey,
    setRole,
  ]);

  useEffect(() => {
    if (hasJoined) {
      setRole(isHost ? 'host' : 'player');
    }
  }, [isHost, hasJoined, setRole]);

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    if (!playerName.trim() || !code) return;

    localStorage.setItem(nameKey, playerName);
    let avatarId: string = useAvatarStore.getState().selectedAvatar || 'random';

    if (avatarId === 'random') {
      const { unlockedAvatars } = useAchievementsStore.getState();
      const keys = ['fox', 'owl', 'bear', 'cat', 'rabbit', 'dog'];
      if (unlockedAvatars['gallo']) keys.push('gallo');
      if (unlockedAvatars['peacock']) keys.push('peacock');
      if (unlockedAvatars['chameleon']) keys.push('chameleon');
      if (unlockedAvatars['bat']) keys.push('bat');
      if (unlockedAvatars['dragon']) keys.push('dragon');
      avatarId = keys[Math.floor(Math.random() * keys.length)];
    }

    const deviceId = initializeDeviceId();
    const response = await joinRoom(code, playerName, avatarId, deviceId);
    if (response && response.status === 'success') {
      setRole(response.isHost ? 'host' : 'player');
      setHasJoined(true);
    } else {
      useAlertStore
        .getState()
        .showAlert(response?.message || 'Error al unirse a la sala', 'Error');
    }
  };

  const fallbackCopy = (text: string) => {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      useAlertStore
        .getState()
        .showAlert('No se pudo copiar. Copia manualmente: ' + text, 'Error');
    }
    document.body.removeChild(textarea);
  };

  const handleCopy = () => {
    const url = window.location.href;
    try {
      navigator.clipboard
        .writeText(url)
        .then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        })
        .catch(() => fallbackCopy(url));
    } catch {
      fallbackCopy(url);
    }
  };

  const handleWhatsAppShare = () => {
    const text = encodeURIComponent(
      `¡Únete a mi sala en QuizPit!\n\nCódigo: ${code}\nEnlace: ${window.location.href}`,
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  const handleChangeAvatar = (avatarId: string) => {
    changeAvatar(avatarId);
    useAvatarStore.getState().setSelectedAvatar(avatarId as AvatarType);
  };

  const lastEmoteTime = useRef(0);
  const handleEmote = (emoteId: string) => {
    if (isEmoteCooldown) return;
    const now = Date.now();
    if (now - lastEmoteTime.current < 2000) return;
    lastEmoteTime.current = now;

    setIsEmoteCooldown(true);
    setTimeout(() => setIsEmoteCooldown(false), 2000);

    const myDeviceId = localStorage.getItem('quizsync_device_id') || '';
    emitEmote(myDeviceId, emoteId);
  };

  const lastPokeTime = useRef(0);
  const handlePoke = (targetId: string) => {
    const now = Date.now();
    if (now - lastPokeTime.current < 1000) return;
    lastPokeTime.current = now;
    emitPoke(targetId);
  };

  const handleBan = async (targetId: string) => {
    const confirmed = await useAlertStore
      .getState()
      .showConfirm(
        '¿Estás seguro que deseas vetar a este jugador de la sala? No podrá volver a ingresar.',
        'Vetar Jugador',
      );
    if (confirmed) banPlayer(targetId);
  };

  const handleTransferHost = async (targetId: string) => {
    const confirmed = await useAlertStore
      .getState()
      .showConfirm(
        '¿Transferir los privilegios de anfitrión a este jugador?',
        'Transferir Host',
      );
    if (confirmed) transferHost(targetId);
  };

  const handleKickPlayer = async (targetId: string) => {
    const confirmed = await useAlertStore
      .getState()
      .showConfirm(
        '¿Expulsar a este jugador? Podrá volver a entrar si tiene el código.',
        'Expulsar Jugador',
      );
    if (confirmed) kickPlayer(targetId);
  };

  const handleStartGame = () => {
    if (isStarting) return;
    setIsStarting(true);
    startGame();
  };

  const handleCategoryChange = async (e: ChangeEvent<HTMLSelectElement>) => {
    try {
      await updateCategory(e.target.value);
      useAlertStore
        .getState()
        .showAlert('¡Tema actualizado exitosamente!', 'Nuevo Tema');
    } catch (error) {
      useAlertStore
        .getState()
        .showAlert(String(error), 'Error al cambiar tema');
    }
  };

  const handleGoHome = async () => {
    if (isHost) {
      const confirmed = await useAlertStore
        .getState()
        .showConfirm(
          'Si sales de la sala, esta se destruirá y todos los jugadores serán expulsados. ¿Estás seguro?',
          'Cerrar Sala',
        );
      if (!confirmed) return;
      destroyRoom();
    } else {
      useGameStore.getState().leaveRoom();
    }
    navigate('/');
  };

  if (isVerifying && !hasJoined) {
    return <Loader text="VERIFICANDO CONEXIÓN..." />;
  }

  if (!hasJoined) {
    return (
      <LobbyJoinCard
        code={code}
        playerName={playerName}
        onPlayerNameChange={setPlayerName}
        onSubmit={handleJoin}
        onCancel={() => navigate('/')}
      />
    );
  }

  return (
    <main
      className={`flex-grow flex flex-col items-center relative p-4 sm:p-6 md:p-8 min-h-screen w-full animate-in fade-in duration-300 ${
        isHost || players.length > 1 ? 'pb-28 sm:pb-32' : 'pb-4 sm:pb-6'
      }`}
    >
      <div className="w-full max-w-5xl flex flex-col gap-3 sm:gap-5 md:gap-6">
        <HomeButton onClick={handleGoHome} />

        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-30 flex items-center gap-2 sm:gap-3 bg-[var(--color-paper-dim)] border-4 border-[var(--color-ink)] px-3 sm:px-5 py-2 sm:py-3 rounded-2xl shadow-[4px_4px_0px_0px_var(--color-ink)]">
          <Users size={22} strokeWidth={2.5} className="sm:!w-6 sm:!h-6" />
          <div className="flex items-baseline gap-1">
            <span className="font-display text-xl sm:text-2xl md:text-3xl leading-none font-black">
              {players.length}
            </span>
            <span className="font-body font-bold text-[10px] sm:text-xs uppercase">
              Jugadores
            </span>
          </div>
        </div>

        <LobbyHeaderCard
          code={code}
          copied={copied}
          categoryName={categoryName}
          quizDescription={quizDescription}
          onCopy={handleCopy}
          onWhatsAppShare={handleWhatsAppShare}
        />

        <section className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4 md:gap-6 mt-2 sm:mt-4 place-items-center">
          {players.map((p) => {
            const isMe =
              p.deviceId === localStorage.getItem('quizsync_device_id');
            return (
              <PlayerCard
                key={p.deviceId}
                player={p}
                emotes={activeEmotes
                  .filter((e) => e.targetId === p.deviceId)
                  .map((e) => ({ id: e.id, payload: e.payload }))}
                isPoked={activePokes.includes(p.deviceId)}
                onPoke={() => handlePoke(p.deviceId)}
                isMe={isMe}
                onChangeAvatar={handleChangeAvatar}
                onTransferHost={() => handleTransferHost(p.deviceId)}
                onKick={() => handleKickPlayer(p.deviceId)}
                onBan={() => handleBan(p.deviceId)}
                onMuteEmotes={() =>
                  useGameStore.getState().toggleMuteEmotes(p.deviceId)
                }
              />
            );
          })}
          {players.length === 0 && (
            <p className="col-span-full text-center font-body text-lg sm:text-xl font-bold text-gray-500 mt-4 sm:mt-8">
              Nadie se ha unido todavía...
            </p>
          )}
        </section>

        <LobbyBottomBar
          playersCount={players.length}
          connectedPlayersCount={players.filter((p) => p.connected).length}
          categories={categories}
          isEmoteCooldown={isEmoteCooldown}
          isStarting={isStarting}
          onEmote={handleEmote}
          onCategoryChange={handleCategoryChange}
          onStartGame={handleStartGame}
        />
      </div>
    </main>
  );
}
