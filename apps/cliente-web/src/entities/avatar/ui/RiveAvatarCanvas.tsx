import { useEffect } from 'react';
import { Alignment, Fit, Layout, useRive } from '@rive-app/react-canvas';

const STATE_MACHINE_NAME = 'QuizPitAvatarSM';

export interface RiveAvatarCanvasProps {
  src: string;
  triggerPower?: number;
  triggerVictory?: number;
  isStunned?: boolean;
  isPressed?: boolean;
  className?: string;
  onLoadError?: () => void;
}

export default function RiveAvatarCanvas({
  src,
  triggerPower,
  triggerVictory,
  isStunned = false,
  isPressed = false,
  className = 'w-full h-full',
  onLoadError,
}: RiveAvatarCanvasProps) {
  const { rive, RiveComponent } = useRive({
    src,
    stateMachines: STATE_MACHINE_NAME,
    autoplay: true,
    layout: new Layout({
      fit: Fit.Contain,
      alignment: Alignment.Center,
    }),
    onLoadError: () => {
      onLoadError?.();
    },
  });

  useEffect(() => {
    if (!rive || !triggerPower) return;
    const inputs = rive.stateMachineInputs(STATE_MACHINE_NAME);
    const input = inputs?.find((item) => item.name === 'triggerPower');
    input?.fire();
  }, [rive, triggerPower]);

  useEffect(() => {
    if (!rive || !triggerVictory) return;
    const inputs = rive.stateMachineInputs(STATE_MACHINE_NAME);
    const input = inputs?.find((item) => item.name === 'triggerVictory');
    input?.fire();
  }, [rive, triggerVictory]);

  useEffect(() => {
    if (!rive) return;
    const inputs = rive.stateMachineInputs(STATE_MACHINE_NAME);
    const stunned = inputs?.find((item) => item.name === 'isStunned');
    if (stunned) stunned.value = isStunned;
  }, [rive, isStunned]);

  useEffect(() => {
    if (!rive) return;
    const inputs = rive.stateMachineInputs(STATE_MACHINE_NAME);
    const pressed = inputs?.find((item) => item.name === 'isPressed');
    if (pressed) pressed.value = isPressed;
  }, [rive, isPressed]);

  return <RiveComponent className={className} />;
}
