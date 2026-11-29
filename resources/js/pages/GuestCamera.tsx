import { Head, Link, router } from '@inertiajs/react';
import * as faceapi from '@vladmandic/face-api';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
    AlertCircle,
    ArrowLeft,
    CheckCircle2,
    LogIn,
    LogOut,
    RefreshCw,
    VideoOff,
} from 'lucide-react';

const card =
    'rounded-2xl border border-[#E4E7EC] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.06),0_12px_32px_-12px_rgba(16,24,40,0.1)]';
const mono = "font-['IBM_Plex_Mono']";

const ghostBtn =
    'inline-flex items-center justify-center gap-2 rounded-full border border-[#D0D5DD] bg-white px-5 py-2.5 text-sm font-semibold text-[#344054] shadow-sm transition hover:bg-[#F9FAFB] disabled:cursor-not-allowed disabled:opacity-50';

const TIMEZONE = 'Asia/Manila';
const MODE_KEY = 'clock-mode';

/* Load the face-api.js models once (files live in /public/models) */
let modelsPromise: Promise<void> | null = null;

const loadModels = () => {
    if (!modelsPromise) {
        modelsPromise = Promise.all([
            faceapi.nets.ssdMobilenetv1.loadFromUri('/models'),
            faceapi.nets.faceLandmark68Net.loadFromUri('/models'),
            faceapi.nets.faceRecognitionNet.loadFromUri('/models'),
        ])
            .then(() => undefined)
            .catch((err) => {
                modelsPromise = null;
                throw err;
            });
    }

    return modelsPromise;
};

type PunchType = 'in' | 'out';

export default function GuestCamera() {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const [cameraReady, setCameraReady] = useState(false);
    const [cameraError, setCameraError] = useState<string | null>(null);
    const [modelsReady, setModelsReady] = useState(false);
    const [mode, setMode] = useState<PunchType>(() => {
        try {
            return localStorage.getItem(MODE_KEY) === 'out' ? 'out' : 'in';
        } catch {
            return 'in';
        }
    });
    const [submitting, setSubmitting] = useState(false);
    const [faceInFrame, setFaceInFrame] = useState(false);
    const [status, setStatus] = useState('');
    const [message, setMessage] = useState<{
        type: 'success' | 'error';
        text: string;
    } | null>(null);
    const [now, setNow] = useState(new Date());

    /* Refs so the auto-scan loop always sees the latest values */
    const modeRef = useRef<PunchType>(mode);
    const busyRef = useRef(false);
    const armedRef = useRef(true); // true = ready to scan the next face

    modeRef.current = mode;

    const changeMode = (next: PunchType) => {
        setMode(next);
        setMessage(null);

        try {
            localStorage.setItem(MODE_KEY, next);
        } catch {
            /* ignore */
        }
    };

    /* Live clock */
    useEffect(() => {
        const t = setInterval(() => setNow(new Date()), 1000);

        return () => clearInterval(t);
    }, []);

    /* Preload models */
    useEffect(() => {
        loadModels()
            .then(() => setModelsReady(true))
            .catch(() =>
                setMessage({
                    type: 'error',
                    text: 'Could not load face models. Check /public/models.',
                }),
            );
    }, []);

    /* Camera (front camera only, needed for face recognition) */
    const stopCamera = useCallback(() => {
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setCameraReady(false);
    }, []);

    const startCamera = useCallback(async () => {
        stopCamera();
        setCameraError(null);

        if (!navigator.mediaDevices?.getUserMedia) {
            setCameraError(
                'Camera is not supported. Open this page over HTTPS (or localhost).',
            );

            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: 'user',
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                },
                audio: false,
            });

            streamRef.current = stream;

            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                await videoRef.current.play();
            }

            setCameraReady(true);
        } catch (err) {
            const name = (err as DOMException).name;

            setCameraError(
                name === 'NotAllowedError'
                    ? 'Camera permission was denied. Allow it in your browser settings.'
                    : name === 'NotFoundError'
                      ? 'No camera was found on this device.'
                      : 'Unable to start the camera.',
            );
        }
    }, [stopCamera]);

    useEffect(() => {
        startCamera();

        return stopCamera;
    }, [startCamera, stopCamera]);

    /* Capture -> read face -> send descriptor to server */
    const punch = async (type: PunchType) => {
        const video = videoRef.current;
        const canvas = canvasRef.current;

        if (!video || !canvas || !video.videoWidth || busyRef.current) {
            return;
        }

        busyRef.current = true;
        setSubmitting(true);
        setMessage(null);

        try {
            setStatus('Scanning face…');

            // Unmirrored frame, same as the registration page
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            canvas.getContext('2d')?.drawImage(video, 0, 0);

            const result = await faceapi
                .detectSingleFace(
                    canvas,
                    new faceapi.SsdMobilenetv1Options({ minConfidence: 0.6 }),
                )
                .withFaceLandmarks()
                .withFaceDescriptor();

            if (!result) {
                throw new Error(
                    'No face detected. Face the camera with good lighting and try again.',
                );
            }

            const blob = await new Promise<Blob | null>((resolve) =>
                canvas.toBlob(resolve, 'image/jpeg', 0.85),
            );

            setStatus('Verifying…');

            await new Promise<void>((resolve) => {
                router.post(
                    '/clock-in',
                    {
                        type,
                        descriptor: Array.from(result.descriptor),
                        ...(blob
                            ? {
                                  photo: new File([blob], 'punch.jpg', {
                                      type: 'image/jpeg',
                                  }),
                              }
                            : {}),
                    },
                    {
                        forceFormData: true,
                        preserveScroll: true,
                        onSuccess: (page) => {
                            const flash = (
                                page.props as { flash?: { status?: string } }
                            ).flash;

                            setMessage({
                                type: 'success',
                                text:
                                    flash?.status ??
                                    (type === 'in'
                                        ? 'Clocked in.'
                                        : 'Clocked out.'),
                            });
                        },
                        onError: (errors) => {
                            setMessage({
                                type: 'error',
                                text:
                                    errors.punch ??
                                    errors.descriptor ??
                                    errors.photo ??
                                    'Something went wrong. Please try again.',
                            });
                        },
                        onFinish: () => resolve(),
                    },
                );
            });
        } catch (err) {
            setMessage({
                type: 'error',
                text: (err as Error).message || 'Could not scan your face.',
            });
        } finally {
            // Wait until the face leaves the camera before scanning again
            armedRef.current = false;
            busyRef.current = false;
            setSubmitting(false);
        }
    };

    /* Auto-scan: when a face appears, punch using the current mode */
    useEffect(() => {
        if (!cameraReady || !modelsReady) {
            return;
        }

        let cancelled = false;
        let timer: ReturnType<typeof setTimeout>;

        const tick = async () => {
            if (cancelled) {
                return;
            }

            const video = videoRef.current;

            if (video && video.videoWidth && !busyRef.current) {
                try {
                    const found = await faceapi.detectSingleFace(
                        video,
                        new faceapi.SsdMobilenetv1Options({
                            minConfidence: 0.7,
                        }),
                    );

                    if (cancelled) {
                        return;
                    }

                    if (!found) {
                        armedRef.current = true;
                        setFaceInFrame(false);
                    } else {
                        setFaceInFrame(true);

                        if (armedRef.current && !busyRef.current) {
                            armedRef.current = false;
                            await punch(modeRef.current);
                        }
                    }
                } catch {
                    /* ignore a failed frame, try again */
                }
            }

            timer = setTimeout(tick, 700);
        };

        tick();

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cameraReady, modelsReady]);

    const isIn = mode === 'in';

    return (
        <>
            <Head title="Clock in">
                <link rel="preconnect" href="https://fonts.bunny.net" />
                <link
                    href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600,700|ibm-plex-mono:400,500"
                    rel="stylesheet"
                />
            </Head>

            <div
                className="min-h-screen bg-[#F5F7FA] font-['Instrument_Sans'] text-[#101828]"
                style={{
                    backgroundImage:
                        'linear-gradient(to bottom, rgba(16,24,40,0.035) 1px, transparent 1px)',
                    backgroundSize: '100% 32px',
                }}
            >
                <div className="mx-auto max-w-2xl space-y-6 px-6 py-8">
                    {/* Top bar */}
                    <div className="flex items-center justify-between">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-1.5 text-sm text-[#475467] hover:text-[#101828]"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            Back
                        </Link>

                        <div className="flex items-center gap-2.5">
                            <span
                                className={`flex h-8 w-8 items-center justify-center rounded-lg bg-[#0E7A5A] ${mono} text-sm font-medium text-white`}
                            >
                                ₱
                            </span>
                            <span className="text-lg font-semibold">
                                SmartPayroll
                            </span>
                        </div>
                    </div>

                    {/* Clock (Philippine time) */}
                    <div className="text-center">
                        <p className={`${mono} text-4xl font-medium`}>
                            {now.toLocaleTimeString('en-US', {
                                hour12: false,
                                timeZone: TIMEZONE,
                            })}
                        </p>
                        <p className="mt-1 text-sm text-[#667085]">
                            {now.toLocaleDateString('en-US', {
                                weekday: 'long',
                                month: 'long',
                                day: 'numeric',
                                year: 'numeric',
                                timeZone: TIMEZONE,
                            })}
                        </p>
                    </div>

                    <div className={`${card} overflow-hidden`}>
                        <div className="border-b border-[#E4E7EC] px-5 py-4">
                            <h1 className="text-base font-semibold">
                                Clock in / out
                            </h1>
                            <p className="mt-1 text-xs text-[#667085]">
                                Set the switch, then look at the camera
                            </p>
                        </div>

                        <div className="space-y-4 p-5">
                            {message && (
                                <div
                                    className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium ${
                                        message.type === 'success'
                                            ? 'bg-[#D1FADF] text-[#05603A]'
                                            : 'bg-[#FEE4E2] text-[#B42318]'
                                    }`}
                                >
                                    {message.type === 'success' ? (
                                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                                    ) : (
                                        <AlertCircle className="h-4 w-4 shrink-0" />
                                    )}
                                    {message.text}
                                </div>
                            )}

                            <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-[#101828]">
                                <video
                                    ref={videoRef}
                                    playsInline
                                    muted
                                    className="h-full w-full -scale-x-100 object-cover"
                                />

                                {cameraReady && (
                                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                                        <div
                                            className={`aspect-[3/4] h-3/4 rounded-[50%] border-2 border-dashed transition-colors ${
                                                faceInFrame
                                                    ? isIn
                                                        ? 'border-[#32D583]'
                                                        : 'border-[#F97066]'
                                                    : 'border-white/60'
                                            }`}
                                        />
                                    </div>
                                )}

                                {submitting && (
                                    <div className="absolute inset-0 flex items-center justify-center bg-[#101828]/60">
                                        <p className="text-sm font-medium text-white">
                                            {status}
                                        </p>
                                    </div>
                                )}

                                {!cameraReady && (
                                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#101828] p-6 text-center">
                                        <VideoOff className="h-8 w-8 text-white/70" />
                                        <p className="text-sm text-white/80">
                                            {cameraError ?? 'Starting camera…'}
                                        </p>
                                        {cameraError && (
                                            <button
                                                type="button"
                                                onClick={startCamera}
                                                className={ghostBtn}
                                            >
                                                <RefreshCw className="h-4 w-4" />
                                                Try again
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>

                            <canvas ref={canvasRef} className="hidden" />

                            {/* ON/OFF switch, like a dark/light mode toggle */}
                            <div className="flex flex-col items-center gap-2.5">
                                <button
                                    type="button"
                                    role="switch"
                                    aria-checked={isIn}
                                    aria-label="Clock in (on) or clock out (off)"
                                    onClick={() =>
                                        changeMode(isIn ? 'out' : 'in')
                                    }
                                    disabled={submitting}
                                    className={`relative h-14 w-32 rounded-full shadow-inner transition-colors duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                                        isIn
                                            ? 'bg-[#0E7A5A] focus-visible:ring-[#0E7A5A]'
                                            : 'bg-[#D92D20] focus-visible:ring-[#D92D20]'
                                    }`}
                                >
                                    {/* Icons on the track */}
                                    <LogOut className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/80" />
                                    <LogIn className="absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/80" />

                                    {/* Knob */}
                                    <span
                                        className={`absolute left-1 top-1 flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-md transition-transform duration-300 ease-out ${
                                            isIn
                                                ? 'translate-x-[72px]'
                                                : 'translate-x-0'
                                        }`}
                                    >
                                        {isIn ? (
                                            <LogIn className="h-5 w-5 text-[#0E7A5A]" />
                                        ) : (
                                            <LogOut className="h-5 w-5 text-[#D92D20]" />
                                        )}
                                    </span>
                                </button>

                                <p
                                    className={`text-sm font-semibold ${
                                        isIn
                                            ? 'text-[#05603A]'
                                            : 'text-[#B42318]'
                                    }`}
                                >
                                    {isIn ? 'Clock in is ON' : 'Clock out is ON'}
                                </p>

                                <p className="text-xs text-[#667085]">
                                    {!modelsReady
                                        ? 'Loading face recognition…'
                                        : faceInFrame
                                          ? 'Face detected'
                                          : 'Waiting for a face…'}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}