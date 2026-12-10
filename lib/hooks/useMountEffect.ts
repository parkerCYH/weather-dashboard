import { useEffect, useRef, type EffectCallback } from "react";

export function useMountEffect(effect: EffectCallback) {
  const effectRef = useRef(effect);
  useEffect(() => effectRef.current(), []);
}
