import { useCallback, useEffect, useRef, useState } from "react";
import { t } from "../i18n";

const MIME_CANDIDATES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

const pickMime = () =>
  typeof MediaRecorder !== "undefined" ? MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported?.(m)) || "" : "";

/** Enregistrement vocal avec limite de durée. */
export default function useRecorder({ maxSeconds = 60 } = {}) {
  const [status, setStatus] = useState("idle"); // idle | recording | done
  const [seconds, setSeconds] = useState(0);
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState(null);
  const [error, setError] = useState("");
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const finishRef = useRef(null);
  const secondsRef = useRef(0);

  const cleanupStream = () => {
    clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const stop = useCallback(() => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    cleanupStream();
  }, []);

  const start = useCallback(async () => {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError(t("L'enregistrement vocal n'est pas pris en charge par ce navigateur."));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickMime();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;
      const chunks = [];

      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onstop = () => {
        const type = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunks, { type });
        const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
        setFile(new File([blob], `shout-vocal.${ext}`, { type: type.split(";")[0] }));
        setUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return URL.createObjectURL(blob);
        });
        setStatus("done");
        finishRef.current?.({ file: new File([blob], `vocal.${ext}`, { type: type.split(";")[0] }), seconds: Math.max(1, secondsRef.current) });
        finishRef.current = null;
      };

      recorder.start(250);
      setSeconds(0);
      secondsRef.current = 0;
      setStatus("recording");
      timerRef.current = setInterval(() => {
        setSeconds((s) => {
          secondsRef.current = s + 1;
          if (s + 1 >= maxSeconds) stop();
          return s + 1;
        });
      }, 1000);
    } catch {
      cleanupStream();
      setError(t("Accès au micro refusé. Autorise-le dans les réglages de ton navigateur."));
    }
  }, [maxSeconds, stop]);

  /** Arrête et renvoie l'enregistrement : Promise<{ file, seconds }>. */
  const finish = useCallback(
    () =>
      new Promise((resolve) => {
        if (recorderRef.current?.state !== "recording") return resolve(null);
        finishRef.current = resolve;
        stop();
      }),
    [stop]
  );

  const reset = useCallback(() => {
    finishRef.current = null;
    stop();
    setUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
    setFile(null);
    setSeconds(0);
    setStatus("idle");
  }, [stop]);

  useEffect(() => () => {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.onstop = null;
      recorderRef.current.stop();
    }
    cleanupStream();
  }, []);

  return { status, seconds, file, url, error, start, stop, finish, reset };
}
