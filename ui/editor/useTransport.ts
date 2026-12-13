"use client";
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import type { Sequence } from "@/lib/edit/sequence";
import { Transport, type TransportState } from "./transport";

/** One Transport for the component's lifetime; follows `seq` when it changes. */
export function useTransport(seq: Sequence, videoRef: RefObject<HTMLVideoElement | null>): Transport {
  const [transport] = useState(() => new Transport(seq));
  const seqRef = useRef(seq);
  useEffect(() => {
    if (seqRef.current !== seq) {
      seqRef.current = seq;
      transport.setSequence(seq);
    }
  }, [seq, transport]);
  useEffect(() => {
    transport.attach(videoRef.current);
    return () => transport.attach(null);
  }, [transport, videoRef]);
  useEffect(() => () => transport.destroy(), [transport]);
  return transport;
}

const SERVER: TransportState = { playing: false, clipId: undefined, ready: false };

export function useTransportState(t: Transport): TransportState {
  return useSyncExternalStore(t.onState, t.getState, () => SERVER);
}

/** Subscribe a DOM writer to the clock (no React renders). */
export function useTimeWriter(t: Transport, write: (time: number) => void) {
  const ref = useRef(write);
  useEffect(() => {
    ref.current = write;
  });
  useEffect(() => t.onTime((time) => ref.current(time)), [t]);
}
