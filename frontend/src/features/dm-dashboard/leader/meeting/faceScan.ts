import { meetingApi, type DmFaceScan, type MeetingApi } from "../../api";

export type ScanStep =
  | { kind: "straight" }
  | { kind: "turn"; direction: "left" | "right" | null }
  | { kind: "sending" };

const MAX_WIDTH = 640;
const STRAIGHT_MS = 900;
const TURN_MS = 1800;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const challengeOptionalByApi = new WeakMap<MeetingApi, Set<number>>();

function isChallengeOptional(api: MeetingApi, sessionDbId: number): boolean {
  return challengeOptionalByApi.get(api)?.has(sessionDbId) ?? false;
}

function markChallengeOptional(api: MeetingApi, sessionDbId: number): void {
  let sessions = challengeOptionalByApi.get(api);
  if (!sessions) {
    sessions = new Set<number>();
    challengeOptionalByApi.set(api, sessions);
  }
  sessions.add(sessionDbId);
}

function captureFrame(video: HTMLVideoElement): Promise<Blob> {
  if (!video.videoWidth) throw new Error("Kamera belum siap.");
  const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Gagal mengambil gambar."))), "image/jpeg", 0.85);
  });
}

export async function scanFace(
  video: HTMLVideoElement,
  sessionDbId: number,
  onStep: (step: ScanStep) => void,
  api: MeetingApi = meetingApi,
): Promise<DmFaceScan> {
  const frames: Blob[] = [];
  let token: string | null = null;

  if (isChallengeOptional(api, sessionDbId)) {
    frames.push(await captureFrame(video));
  } else {
    const challenge = await api.faceChallenge(sessionDbId);
    token = challenge.token;

    if (challenge.required) {
      onStep({ kind: "straight" });
      await wait(STRAIGHT_MS);
      frames.push(await captureFrame(video));
      onStep({ kind: "turn", direction: challenge.direction });
      await wait(TURN_MS / 2);
      frames.push(await captureFrame(video));
      await wait(TURN_MS / 2);
      frames.push(await captureFrame(video));
    } else {
      markChallengeOptional(api, sessionDbId);
      frames.push(await captureFrame(video));
    }
  }

  onStep({ kind: "sending" });
  return api.faceScan(sessionDbId, frames, token);
}
