import { useRef, useEffect, useState, forwardRef, useImperativeHandle } from 'react';

export interface WebcamHandle {
  getVideo: () => HTMLVideoElement | null;
  capture: () => string | null;
}

interface WebcamProps {
  on?: boolean;
  mirrored?: boolean;
  className?: string;
}

const Webcam = forwardRef<WebcamHandle, WebcamProps>(function Webcam({ on = false, mirrored = true, className = '' }, ref) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useImperativeHandle(ref, () => ({
    getVideo: () => videoRef.current,
    capture: () => {
      const v = videoRef.current;
      if (!v || v.readyState < 2) return null;
      const c = document.createElement('canvas');
      c.width = v.videoWidth || 640;
      c.height = v.videoHeight || 480;
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(v, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.85);
    },
  }));

  useEffect(() => {
    if (!on) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setReady(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setError(null);
    setReady(false);

    navigator.mediaDevices
      .getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const v = videoRef.current;
        if (!v) return;
        v.srcObject = stream;
        v.onloadeddata = () => {
          setReady(true);
        };
        v.onerror = () => {
          setError('Video playback error');
        };
        v.play().catch((e) => {
          console.error('Play error:', e);
          setError('Could not start video playback');
        });
      })
      .catch((err) => {
        console.error('getUserMedia error:', err);
        setError(
          err.name === 'NotAllowedError'
            ? 'Camera access denied. Please allow camera permissions and reload.'
            : 'Could not access camera. Make sure it is connected and not in use.'
        );
      });

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [on]);

  return (
    <div className={`relative ${className}`} style={{ background: '#111' }}>
      {error && (
        <div className="absolute inset-0 flex items-center justify-center z-10">
          <div className="text-center px-4">
            <div className="text-red-400 text-sm font-medium mb-1">Camera Error</div>
            <div className="text-gray-400 text-xs">{error}</div>
          </div>
        </div>
      )}
      {!ready && on && !error && (
        <div className="absolute inset-0 flex items-center justify-center z-10">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <div className="text-gray-400 text-xs">Starting camera...</div>
          </div>
        </div>
      )}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        width={640}
        height={480}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          transform: mirrored ? 'scaleX(-1)' : 'none',
          opacity: ready ? 1 : 0,
          transition: 'opacity 0.3s',
        }}
      />
    </div>
  );
});

export default Webcam;
