import AppLayout from '@/layouts/app-layout';
import { Head, router } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as faceapi from '@vladmandic/face-api';

import {
    Camera,
    CheckCircle2,
    Loader2,
    XCircle,
    AlertCircle,
    UserCheck,
    LogOut,
    Shield,
    Clock,
} from 'lucide-react';

interface Props {
    enrolled: number;
}

export default function FaceAttendancePage({ enrolled = 0 }: Props) {
    // Add CSS animation
    useEffect(() => {
        const style = document.createElement('style');
        style.textContent = `
            @keyframes slide-in {
                from { opacity: 0; transform: translateY(-10px); }
                to { opacity: 1; transform: translateY(0); }
            }
            .animate-slide-in { animation: slide-in 0.3s ease-out; }
        `;
        document.head.appendChild(style);
        return () => document.head.removeChild(style);
    }, []);
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const streamRef = useRef<MediaStream | null>(null);

    const [cameraReady, setCameraReady] = useState(false);
    const [modelsLoaded, setModelsLoaded] = useState(false);
    const [scanning, setScanning] = useState(false);
    const [cameraError, setCameraError] = useState<string | null>(null);
    const [result, setResult] = useState<{
        type: 'success' | 'error' | 'info';
        message: string;
        name?: string;
        time?: string;
        action?: 'time_in' | 'time_out';
    } | null>(null);
    const [lastScanTime, setLastScanTime] = useState<number>(0);
    const scanCooldown = useRef<NodeJS.Timeout | null>(null);

    // Load face recognition models
    useEffect(() => {
        let mounted = true;

        async function loadModels() {
            try {
                await faceapi.nets.tinyFaceDetector.loadFromUri('/models');
                await faceapi.nets.faceLandmark68Net.loadFromUri('/models');
                await faceapi.nets.faceRecognitionNet.loadFromUri('/models');

                if (mounted) {
                    setModelsLoaded(true);
                }
            } catch (error) {
                console.error('Model loading error:', error);

                if (mounted) {
                    setCameraError(
                        'Unable to load face recognition models. Check public/models.'
                    );
                }
            }
        }

        loadModels();

        return () => {
            mounted = false;
        };
    }, []);

    // Stop camera
    const stopCamera = useCallback(() => {
        streamRef.current?.getTracks().forEach(track => track.stop());
        streamRef.current = null;

        if (videoRef.current) {
            videoRef.current.srcObject = null;
        }

        setCameraReady(false);
    }, []);

    // Start camera
    const startCamera = useCallback(async () => {
        stopCamera();
        setCameraError(null);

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
        } catch (error) {
            console.error(error);
            setCameraError(
                'Unable to open camera. Please allow camera permission and use HTTPS or localhost.'
            );
        }
    }, [stopCamera]);

    useEffect(() => {
        startCamera();

        return () => {
            stopCamera();
            if (scanCooldown.current) {
                clearTimeout(scanCooldown.current);
            }
        };
    }, [startCamera, stopCamera]);

    // Generate 128-number face descriptor from current video frame
    const generateDescriptor = async (): Promise<number[]> => {
        const video = videoRef.current;
        const canvas = canvasRef.current;

        if (!video || !canvas || !video.videoWidth) {
            throw new Error('Camera not ready');
        }

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas context not available');

        context.drawImage(video, 0, 0);

        const image = await faceapi.fetchImage(canvas);

        const detection = await faceapi
            .detectSingleFace(
                image,
                new faceapi.TinyFaceDetectorOptions({
                    inputSize: 416,
                    scoreThreshold: 0.5,
                })
            )
            .withFaceLandmarks()
            .withFaceDescriptor();

        if (!detection) {
            throw new Error('No face detected. Please position your face in the frame.');
        }

        return Array.from(detection.descriptor);
    };

    // Submit face descriptor to Laravel for attendance
    const scanFace = async () => {
        const now = Date.now();
        if (now - lastScanTime < 3000) {
            return; // Prevent rapid scans
        }
        setLastScanTime(now);

        if (!modelsLoaded || !cameraReady || scanning) {
            return;
        }

        setScanning(true);
        setResult({ type: 'info', message: 'Scanning face...' });

        try {
            const descriptor = await generateDescriptor();

            const response = await fetch(route('face-attendance.store'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
                body: JSON.stringify({ descriptor }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Face not recognized');
            }

            const isTimeIn = data.action === 'time_in';
            setResult({
                type: 'success',
                message: isTimeIn ? 'Clocked in successfully!' : 'Clocked out successfully!',
                name: data.name,
                time: data.time,
                action: data.action,
            });

            // Auto-clear success message after 5 seconds
            scanCooldown.current = setTimeout(() => {
                setResult(null);
            }, 5000);

        } catch (error) {
            setResult({
                type: 'error',
                message: error instanceof Error ? error.message : 'Face recognition failed. Please try again.',
            });

            // Auto-clear error message after 5 seconds
            scanCooldown.current = setTimeout(() => {
                setResult(null);
            }, 5000);
        } finally {
            setScanning(false);
        }
    };

    // Auto-scan when face is detected (optional: continuous scanning)
    const [autoScan, setAutoScan] = useState(false);

    useEffect(() => {
        if (!autoScan || !cameraReady || !modelsLoaded || scanning) return;

        let animationFrame: number;
        let lastAutoScan = 0;

        const autoScanLoop = async () => {
            if (!autoScan || scanning) {
                animationFrame = requestAnimationFrame(autoScanLoop);
                return;
            }

            const now = Date.now();
            // Only auto-scan every 10 seconds max
            if (now - lastAutoScan < 10000) {
                animationFrame = requestAnimationFrame(autoScanLoop);
                return;
            }

            try {
                const video = videoRef.current;
                const canvas = canvasRef.current;

                if (!video || !canvas || !video.videoWidth) {
                    animationFrame = requestAnimationFrame(autoScanLoop);
                    return;
                }

                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                const context = canvas.getContext('2d');
                if (!context) {
                    animationFrame = requestAnimationFrame(autoScanLoop);
                    return;
                }

                context.drawImage(video, 0, 0);
                const image = await faceapi.fetchImage(canvas);

                const detection = await faceapi
                    .detectSingleFace(
                        image,
                        new faceapi.TinyFaceDetectorOptions({
                            inputSize: 320,
                            scoreThreshold: 0.5,
                        })
                    )
                    .withFaceLandmarks()
                    .withFaceDescriptor();

                // Only auto-scan if a good face is detected
                if (detection && detection.detection.box.width > video.videoWidth * 0.15) {
                    lastAutoScan = now;
                    scanFace();
                }
            } catch (e) {
                // Ignore auto-scan errors
            }

            animationFrame = requestAnimationFrame(autoScanLoop);
        };

        animationFrame = requestAnimationFrame(autoScanLoop);

        return () => {
            cancelAnimationFrame(animationFrame);
        };
    }, [autoScan, cameraReady, modelsLoaded, scanning]);

    const getActionIcon = (action?: 'time_in' | 'time_out') => {
        if (action === 'time_in') return <UserCheck className="h-6 w-6" />;
        if (action === 'time_out') return <LogOut className="h-6 w-6" />;
        return <Shield className="h-6 w-6" />;
    };

    const getActionLabel = (action?: 'time_in' | 'time_out') => {
        if (action === 'time_in') return 'TIME IN';
        if (action === 'time_out') return 'TIME OUT';
        return 'SCAN';
    };

    return (
        <AppLayout>
            <Head title="Face Attendance" />

            <div className="min-h-screen bg-gray-50 p-6 text-gray-900">
                <div className="mx-auto max-w-6xl space-y-6">

                    <div>
                        <h1 className="text-2xl font-bold">Face Attendance</h1>
                        <p className="mt-1 text-sm text-gray-500">
                            Clock in/out using face recognition
                        </p>
                        <p className="mt-2 text-sm">
                            Enrolled employees: <strong>{enrolled}</strong>
                        </p>
                    </div>

                    {!modelsLoaded && (
                        <div className="rounded-lg bg-yellow-100 p-3 text-sm text-yellow-800 flex items-center gap-2">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Loading face recognition models...
                        </div>
                    )}

                    {cameraError && (
                        <div className="rounded-lg bg-red-100 p-3 text-sm text-red-700 flex items-center gap-2">
                            <AlertCircle className="h-4 w-4" />
                            {cameraError}
                        </div>
                    )}

                    {result && (
                        <div
                            className={`rounded-lg p-4 text-sm flex items-start gap-3 animate-slide-in ${
                                result.type === 'success'
                                    ? 'bg-green-100 text-green-800 border border-green-200'
                                    : result.type === 'error'
                                    ? 'bg-red-100 text-red-800 border border-red-200'
                                    : 'bg-blue-100 text-blue-800 border border-blue-200'
                            }`}
                        >
                            <div className="flex-shrink-0 mt-0.5">
                                {result.type === 'success' && <CheckCircle2 className="h-5 w-5" />}
                                {result.type === 'error' && <XCircle className="h-5 w-5" />}
                                {result.type === 'info' && <Loader2 className="h-5 w-5 animate-spin" />}
                            </div>
                            <div className="flex-1">
                                <p className="font-medium flex items-center gap-2">
                                    {result.message}
                                    {result.action && (
                                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-white/50">
                                            {getActionLabel(result.action)}
                                        </span>
                                    )}
                                </p>
                                {result.name && (
                                    <p className="mt-1">{result.name}</p>
                                )}
                                {result.time && (
                                    <p className="mt-1 text-xs opacity-80">{result.time}</p>
                                )}
                            </div>
                        </div>
                    )}

                    <div className="grid gap-6 lg:grid-cols-3">

                        {/* Camera View */}
                        <div className="lg:col-span-2">
                            <div className="rounded-xl border bg-white p-5 shadow-sm">
                                <h2 className="mb-4 font-semibold flex items-center gap-2">
                                    <Camera className="h-5 w-5 text-gray-500" />
                                    Camera
                                </h2>

                                <div className="relative overflow-hidden rounded-lg bg-black">
                                    <video
                                        ref={videoRef}
                                        autoPlay
                                        muted
                                        playsInline
                                        className="aspect-video w-full object-cover"
                                    />

                                    <canvas
                                        ref={canvasRef}
                                        className="hidden"
                                    />

                                    {!cameraReady && (
                                        <div className="absolute inset-0 flex items-center justify-center text-white">
                                            <div className="text-center">
                                                <Camera className="h-12 w-12 mx-auto mb-2 opacity-50" />
                                                <p>Camera is off</p>
                                            </div>
                                        </div>
                                    )}

                                    {/* Face detection overlay */}
                                    {cameraReady && modelsLoaded && (
                                        <FaceDetectionOverlay
                                            videoRef={videoRef}
                                            canvasRef={canvasRef}
                                        />
                                    )}
                                </div>

                                <div className="mt-5 flex flex-wrap items-center gap-4">
                                    <button
                                        type="button"
                                        onClick={scanFace}
                                        disabled={!cameraReady || !modelsLoaded || scanning}
                                        className="flex items-center gap-2 rounded-lg bg-green-700 px-6 py-3 text-base font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 transition hover:bg-green-800"
                                    >
                                        {scanning ? (
                                            <>
                                                <Loader2 className="h-5 w-5 animate-spin" />
                                                Scanning...
                                            </>
                                        ) : (
                                            <>
                                                <Shield className="h-5 w-5" />
                                                Scan Face
                                            </>
                                        )}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={startCamera}
                                        disabled={cameraReady || scanning}
                                        className="flex items-center gap-2 rounded-lg border px-4 py-2 text-sm disabled:opacity-50"
                                    >
                                        <Camera className="h-4 w-4" />
                                        Start Camera
                                    </button>

                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={autoScan}
                                            onChange={e => setAutoScan(e.target.checked)}
                                            disabled={scanning || !cameraReady || !modelsLoaded}
                                            className="rounded border-gray-300 text-green-700 focus:ring-green-500 h-4 w-4"
                                        />
                                        <span className="text-sm text-gray-600">
                                            Auto-scan (every 10s when face detected)
                                        </span>
                                    </label>
                                </div>

                                <p className="mt-3 text-sm text-gray-500">
                                    Position your face in the frame and click <strong>Scan Face</strong>
                                </p>
                            </div>
                        </div>

                        {/* Instructions & Status */}
                        <div className="space-y-4">
                            <div className="rounded-xl border bg-white p-5 shadow-sm">
                                <h2 className="mb-4 font-semibold flex items-center gap-2">
                                    <Shield className="h-5 w-5 text-gray-500" />
                                    How it Works
                                </h2>
                                <div className="space-y-3 text-sm text-gray-600">
                                    <div className="flex items-start gap-3">
                                        <div className="flex-shrink-0 w-6 h-6 rounded-full bg-green-100 flex items-center justify-center">
                                            <span className="text-xs font-bold text-green-700">1</span>
                                        </div>
                                        <div>
                                            <p className="font-medium">Register your face first</p>
                                            <p className="text-xs text-gray-500">Go to Face Registration to enroll 5 face samples</p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-3">
                                        <div className="flex-shrink-0 w-6 h-6 rounded-full bg-green-100 flex items-center justify-center">
                                            <span className="text-xs font-bold text-green-700">2</span>
                                        </div>
                                        <div>
                                            <p className="font-medium">Position your face in the camera</p>
                                            <p className="text-xs text-gray-500">Make sure your face is well-lit and centered</p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-3">
                                        <div className="flex-shrink-0 w-6 h-6 rounded-full bg-green-100 flex items-center justify-center">
                                            <span className="text-xs font-bold text-green-700">3</span>
                                        </div>
                                        <div>
                                            <p className="font-medium">Click Scan Face</p>
                                            <p className="text-xs text-gray-500">System will identify you and clock in/out automatically</p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-3">
                                        <div className="flex-shrink-0 w-6 h-6 rounded-full bg-green-100 flex items-center justify-center">
                                            <span className="text-xs font-bold text-green-700">4</span>
                                        </div>
                                        <div>
                                            <p className="font-medium">Done!</p>
                                            <p className="text-xs text-gray-500">Your attendance is recorded with timestamp</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="rounded-xl border bg-white p-5 shadow-sm">
                                <h2 className="mb-4 font-semibold flex items-center gap-2">
                                    <Clock className="h-5 w-5 text-gray-500" />
                                    Attendance Rules
                                </h2>
                                <div className="space-y-2 text-sm text-gray-600">
                                    <div className="flex items-center gap-2 text-xs">
                                        <span className="w-5 h-5 rounded-full bg-yellow-100 flex items-center justify-center text-yellow-700 font-medium">⏰</span>
                                        <span>Late if clock in after <strong>9:00 AM</strong></span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs">
                                        <span className="w-5 h-5 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-medium">⏱</span>
                                        <span>Minimum <strong>60 seconds</strong> between scans</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs">
                                        <span className="w-5 h-5 rounded-full bg-purple-100 flex items-center justify-center text-purple-700 font-medium">💰</span>
                                        <span>Overtime after <strong>8 hours</strong> worked</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs">
                                        <span className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center text-green-700 font-medium">✓</span>
                                        <span>Auto detects <strong>Time In / Time Out</strong></span>
                                    </div>
                                </div>
                            </div>

                            <div className="rounded-xl border bg-white p-5 shadow-sm">
                                <h2 className="mb-4 font-semibold flex items-center gap-2">
                                    <AlertCircle className="h-5 w-5 text-gray-500" />
                                    Tips for Best Results
                                </h2>
                                <ul className="space-y-2 text-sm text-gray-600">
                                    <li className="flex items-start gap-2">💡 Ensure good lighting (avoid backlighting)</li>
                                    <li className="flex items-start gap-2">👓 Remove glasses if recognition fails</li>
                                    <li className="flex items-start gap-2">😊 Keep a neutral expression</li>
                                    <li className="flex items-start gap-2">📱 Use a stable internet connection</li>
                                    <li className="flex items-start gap-2">🔄 Re-register if appearance changed significantly</li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            </AppLayout>
    );
}

// Face detection overlay component
function FaceDetectionOverlay({
    videoRef,
    canvasRef,
}: {
    videoRef: React.RefObject<HTMLVideoElement>;
    canvasRef: React.RefObject<HTMLCanvasElement>;
}) {
    const overlayRef = useRef<HTMLCanvasElement>(null);
    const [detections, setDetections] = useState<faceapi.FaceDetection[]>([]);

    useEffect(() => {
        if (!videoRef.current || !overlayRef.current) return;

        const video = videoRef.current;
        const overlay = overlayRef.current;

        // Match overlay size to video
        const updateSize = () => {
            overlay.width = video.videoWidth;
            overlay.height = video.videoHeight;
            overlay.style.width = '100%';
            overlay.style.height = '100%';
        };

        updateSize();
        window.addEventListener('resize', updateSize);

        let animationFrame: number;
        let lastDetect = 0;

        const detectLoop = async () => {
            if (!videoRef.current || !faceapi.nets.tinyFaceDetector.isLoaded) {
                animationFrame = requestAnimationFrame(detectLoop);
                return;
            }

            const now = Date.now();
            // Throttle detection to ~10fps
            if (now - lastDetect < 100) {
                animationFrame = requestAnimationFrame(detectLoop);
                return;
            }
            lastDetect = now;

            try {
                const detection = await faceapi
                    .detectSingleFace(
                        video,
                        new faceapi.TinyFaceDetectorOptions({
                            inputSize: 320,
                            scoreThreshold: 0.5,
                        })
                    )
                    .withFaceLandmarks();

                if (detection) {
                    setDetections([detection.detection]);
                } else {
                    setDetections([]);
                }
            } catch (e) {
                // Ignore detection errors
            }

            animationFrame = requestAnimationFrame(detectLoop);
        };

        animationFrame = requestAnimationFrame(detectLoop);

        return () => {
            cancelAnimationFrame(animationFrame);
            window.removeEventListener('resize', updateSize);
        };
    }, [videoRef, canvasRef]);

    useEffect(() => {
        if (!overlayRef.current || detections.length === 0) return;

        const overlay = overlayRef.current;
        const ctx = overlay.getContext('2d');
        if (!ctx) return;

        // Clear
        ctx.clearRect(0, 0, overlay.width, overlay.height);

        // Draw detection box
        detections.forEach(detection => {
            const box = detection.box;
            const x = box.x;
            const y = box.y;
            const width = box.width;
            const height = box.height;

            // Check if face is large enough
            const isGoodSize = width > overlay.width * 0.15;

            ctx.strokeStyle = isGoodSize ? '#10B981' : '#F59E0B';
            ctx.lineWidth = 3;
            ctx.strokeRect(x, y, width, height);

            // Draw corners
            const cornerLength = 20;
            ctx.lineWidth = 4;
            ctx.strokeStyle = isGoodSize ? '#10B981' : '#F59E0B';

            // Top-left
            ctx.beginPath();
            ctx.moveTo(x, y + cornerLength);
            ctx.lineTo(x, y);
            ctx.lineTo(x + cornerLength, y);
            ctx.stroke();

            // Top-right
            ctx.beginPath();
            ctx.moveTo(x + width - cornerLength, y);
            ctx.lineTo(x + width, y);
            ctx.lineTo(x + width, y + cornerLength);
            ctx.stroke();

            // Bottom-left
            ctx.beginPath();
            ctx.moveTo(x, y + height - cornerLength);
            ctx.lineTo(x, y + height);
            ctx.lineTo(x + cornerLength, y + height);
            ctx.stroke();

            // Bottom-right
            ctx.beginPath();
            ctx.moveTo(x + width - cornerLength, y + height);
            ctx.lineTo(x + width, y + height);
            ctx.lineTo(x + width, y + height - cornerLength);
            ctx.stroke();

            // Label
            ctx.fillStyle = isGoodSize ? '#10B981' : '#F59E0B';
            ctx.font = '14px Instrument Sans, sans-serif';
            ctx.fillText(
                isGoodSize ? 'Face detected ✓' : 'Move closer',
                x,
                y - 10
            );
        });
    }, [detections]);

    return (
        <canvas
            ref={overlayRef}
            className="absolute inset-0 w-full h-full pointer-events-none"
            style={{ width: '100%', height: '100%' }}
        />
    );
}