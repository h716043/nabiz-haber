import { useCallback, useEffect, useRef, useState } from 'react';

export function useSpeechRadio() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [rate, setRate] = useState(1);
  const [modeLabel, setModeLabel] = useState('Radyo');

  const queueRef = useRef([]);
  const indexRef = useRef(0);
  const rateRef = useRef(1);
  const activeRef = useRef(false);

  queueRef.current = queue;
  indexRef.current = index;
  rateRef.current = rate;

  const pickTurkishVoice = useCallback(() => {
    if (!supported) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    return (
      voices.find((v) => v.lang?.toLowerCase().startsWith('tr-tr')) ||
      voices.find((v) => v.lang?.toLowerCase().startsWith('tr')) ||
      null
    );
  }, [supported]);

  const speakItem = useCallback(
    (items, idx) => {
      if (!supported || !items.length || idx < 0 || idx >= items.length) {
        activeRef.current = false;
        setSpeaking(false);
        setPaused(false);
        return;
      }
      window.speechSynthesis.cancel();
      const item = items[idx];
      const utter = new SpeechSynthesisUtterance(item.speechText || item.title);
      utter.lang = 'tr-TR';
      utter.rate = rateRef.current;
      const trVoice = pickTurkishVoice();
      if (trVoice) utter.voice = trVoice;

      utter.onstart = () => {
        activeRef.current = true;
        setSpeaking(true);
        setPaused(false);
      };
      utter.onend = () => {
        if (!activeRef.current) return;
        const nextIdx = indexRef.current + 1;
        if (nextIdx < queueRef.current.length) {
          setIndex(nextIdx);
          speakItem(queueRef.current, nextIdx);
        } else {
          activeRef.current = false;
          setSpeaking(false);
          setPaused(false);
        }
      };
      utter.onerror = () => {
        activeRef.current = false;
        setSpeaking(false);
        setPaused(false);
      };

      window.speechSynthesis.speak(utter);
    },
    [supported, pickTurkishVoice]
  );

  const playQueue = useCallback(
    (items, label = 'Son Dakika Radyo') => {
      if (!supported || !items?.length) return false;
      setModeLabel(label);
      setQueue(items);
      setIndex(0);
      activeRef.current = true;
      speakItem(items, 0);
      return true;
    },
    [supported, speakItem]
  );

  const togglePause = useCallback(() => {
    if (!supported) return;
    if (!speaking && queueRef.current.length > 0) {
      activeRef.current = true;
      speakItem(queueRef.current, indexRef.current);
      return;
    }
    if (window.speechSynthesis.paused || paused) {
      window.speechSynthesis.resume();
      setPaused(false);
    } else {
      window.speechSynthesis.pause();
      setPaused(true);
    }
  }, [supported, speaking, paused, speakItem]);

  const next = useCallback(() => {
    const nextIdx = Math.min(queueRef.current.length - 1, indexRef.current + 1);
    setIndex(nextIdx);
    activeRef.current = true;
    speakItem(queueRef.current, nextIdx);
  }, [speakItem]);

  const prev = useCallback(() => {
    const prevIdx = Math.max(0, indexRef.current - 1);
    setIndex(prevIdx);
    activeRef.current = true;
    speakItem(queueRef.current, prevIdx);
  }, [speakItem]);

  const stop = useCallback(() => {
    activeRef.current = false;
    if (supported) window.speechSynthesis.cancel();
    setQueue([]);
    setIndex(0);
    setSpeaking(false);
    setPaused(false);
  }, [supported]);

  const cycleRate = useCallback(() => {
    const speeds = [0.85, 1, 1.25, 1.5];
    const nextRate = speeds[(speeds.indexOf(rateRef.current) + 1) % speeds.length];
    setRate(nextRate);
    rateRef.current = nextRate;
    if (speaking && !paused) {
      speakItem(queueRef.current, indexRef.current);
    }
  }, [speaking, paused, speakItem]);

  useEffect(() => {
    return () => {
      if (supported) window.speechSynthesis.cancel();
    };
  }, [supported]);

  return {
    supported,
    isOpen: queue.length > 0,
    currentItem: queue[index] || null,
    index,
    total: queue.length,
    speaking,
    paused,
    rate,
    modeLabel,
    playQueue,
    togglePause,
    next,
    prev,
    stop,
    cycleRate,
  };
}
