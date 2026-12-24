
import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ShieldCheck, Users, Crown, Upload, CheckCircle, Camera, RefreshCw, XCircle, ArrowRight, Check } from 'lucide-react';

// --- Button ---
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'destructive' | 'ghost';
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({ 
  children, 
  variant = 'primary', 
  fullWidth = false, 
  className = '', 
  ...props 
}) => {
  const baseStyle = "min-h-[52px] rounded-full px-6 text-sm font-semibold tracking-[-0.01em] transition-all duration-200 flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-deep disabled:cursor-not-allowed disabled:opacity-55";
  const variants = {
    primary: "border border-transparent bg-brand text-ink hover:brightness-95 active:brightness-90",
    secondary: "border border-line bg-white text-ink hover:bg-surface",
    destructive: "border border-transparent bg-danger text-white hover:brightness-95",
    ghost: "border border-transparent bg-transparent text-muted hover:bg-surface-2 hover:text-ink"
  };

  return (
    <button 
      className={`${baseStyle} ${variants[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

// --- Input ---
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

export const Input: React.FC<InputProps> = ({ label, className = '', ...props }) => {
  const autoId = React.useId();
  const id = props.id || autoId;
  return (
    <div className="w-full mb-4">
      {label && <label htmlFor={id} className="mb-2 block text-sm font-semibold text-ink">{label}</label>}
      <input 
        className={`h-[52px] w-full rounded-input border border-transparent bg-surface-2 px-4 text-ink transition-all placeholder:text-muted focus:border-brand-deep focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-deep/15 ${className}`}
        {...props}
        id={id}
      />
    </div>
  );
};

// --- File Upload ---
interface FileUploadProps {
    /** The chosen file was refused: ask for another. */
    invalid?: boolean;
    label: string;
    onFileSelect?: (file: File) => void;
    accept?: string;
}
export const FileUpload: React.FC<FileUploadProps> = ({ label, onFileSelect, accept, invalid = false }) => {
    const fileInputRef = React.useRef<HTMLInputElement>(null);
    const [fileName, setFileName] = React.useState<string | null>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setFileName(`${file.name} · ${(file.size / (1024 * 1024)).toFixed(1)} MB`);
            if (onFileSelect) {
                onFileSelect(file);
            }
        }
    };

    return (
        <div className="w-full">
            <label className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
            <input 
                type="file" 
                accept={accept}
                ref={fileInputRef} 
                className="hidden" 
                onChange={handleFileChange}
            />
            <div 
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center transition-colors cursor-pointer group ${fileName && invalid ? 'border-red-300 bg-red-50' : fileName ? 'border-green-500 bg-green-50' : 'border-gray-200 hover:border-brand-deep hover:bg-brand/10'}`}
            >
                {fileName ? (
                    <>
                        {invalid ? <Upload size={24} className="mb-2 text-red-500" /> : <CheckCircle size={24} className="mb-2 text-green-500" />}
                        <span className={`text-xs font-medium truncate max-w-full px-4 ${invalid ? 'text-red-700' : 'text-green-700'}`}>{invalid ? 'Tap to choose a different photo' : fileName}</span>
                    </>
                ) : (
                    <>
                        <Upload size={24} className="mb-2 text-gray-400 group-hover:text-brand-deep" />
                        <span className="text-xs text-gray-400 group-hover:text-brand-deep">Tap to choose a photo or file</span>
                    </>
                )}
            </div>
        </div>
    );
};

// --- Camera Capture (3D Verification) ---
export interface VerificationPhotos {
    front: string;
    left: string;
    right: string;
}

interface CameraCaptureProps {
    onCapture?: (photos: VerificationPhotos) => void;
}

type CaptureStep = 'intro' | 'front' | 'left' | 'right' | 'review';

export const CameraCapture: React.FC<CameraCaptureProps> = ({ onCapture }) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    
    const [stream, setStream] = useState<MediaStream | null>(null);
    const [step, setStep] = useState<CaptureStep>('intro');
    const [photos, setPhotos] = useState<Partial<VerificationPhotos>>({});
    const [error, setError] = useState<string | null>(null);

    const startCamera = async () => {
        try {
            setError(null);
            const mediaStream = await navigator.mediaDevices.getUserMedia({ 
                video: { facingMode: 'user' } 
            });
            setStream(mediaStream);
            setStep('front');
            // Delay to allow video element to mount
            setTimeout(() => {
                if (videoRef.current) {
                    videoRef.current.srcObject = mediaStream;
                }
            }, 100);
        } catch (err) {
            console.error("Error accessing camera:", err);
            setError("Could not access camera. Please allow camera permissions.");
        }
    };

    const stopCamera = () => {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            setStream(null);
        }
    };

    const captureCurrentStep = () => {
        if (videoRef.current && canvasRef.current) {
            const video = videoRef.current;
            const canvas = canvasRef.current;
            const context = canvas.getContext('2d');

            if (context) {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                context.drawImage(video, 0, 0, canvas.width, canvas.height);
                
                const imageDataUrl = canvas.toDataURL('image/jpeg');
                
                if (step === 'front') {
                    setPhotos(prev => ({ ...prev, front: imageDataUrl }));
                    setStep('left');
                } else if (step === 'left') {
                    setPhotos(prev => ({ ...prev, left: imageDataUrl }));
                    setStep('right');
                } else if (step === 'right') {
                    setPhotos(prev => ({ ...prev, right: imageDataUrl }));
                    setStep('review');
                    stopCamera();
                }
            }
        }
    };

    const confirmPhotos = () => {
        if (photos.front && photos.left && photos.right && onCapture) {
            onCapture(photos as VerificationPhotos);
        }
    };

    const retakeAll = () => {
        setPhotos({});
        startCamera();
    };

    // Cleanup
    useEffect(() => {
        return () => {
            if (stream) {
                stream.getTracks().forEach(track => track.stop());
            }
        };
    }, [stream]);

    // Instructions based on step
    const getInstruction = () => {
        switch(step) {
            case 'front': return "Look Straight Ahead";
            case 'left': return "Turn Head Left";
            case 'right': return "Turn Head Right";
            default: return "";
        }
    };

    return (
        <div className="w-full">
            <label className="block text-sm font-medium text-gray-700 mb-2">Live 3D Verification</label>
            
            <div className="border-2 border-dashed border-gray-300 rounded-xl overflow-hidden bg-gray-50 relative w-full aspect-[3/4] max-h-[400px] flex flex-col items-center justify-center">
                
                {step === 'intro' && (
                    <div className="flex flex-col items-center gap-3 p-4 text-center">
                        <div className="w-16 h-16 bg-brand/10 rounded-full flex items-center justify-center text-brand-deep mb-2">
                            <Camera size={32} />
                        </div>
                        <h3 className="font-semibold text-gray-900">Liveness Check</h3>
                        <p className="text-xs text-gray-500 max-w-[220px]">
                            We need 3 photos: Front, Left, and Right views of your face.
                        </p>
                        <Button type="button" onClick={startCamera} className="mt-2 h-10 text-sm">
                            Start Camera
                        </Button>
                    </div>
                )}

                {(step === 'front' || step === 'left' || step === 'right') && (
                     <div className="relative w-full h-full bg-black">
                        <video 
                           ref={videoRef} 
                           autoPlay 
                           playsInline 
                           muted
                           className="w-full h-full object-cover transform scale-x-[-1]" 
                       />
                       <canvas ref={canvasRef} className="hidden" />
                       
                       {/* Instruction Overlay */}
                       <div className="absolute top-6 left-0 right-0 text-center">
                           <span className="bg-black/50 text-white px-4 py-1 rounded-full text-sm font-medium backdrop-blur-sm">
                               {getInstruction()}
                           </span>
                       </div>

                       <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-4">
                           <button 
                               onClick={captureCurrentStep}
                               className="bg-white p-1 rounded-full border-4 border-gray-200/50 hover:scale-105 transition-transform"
                           >
                               <div className="w-16 h-16 bg-white border-4 border-brand rounded-full"></div>
                           </button>
                       </div>
                   </div>
                )}

                {step === 'review' && (
                    <div className="w-full h-full p-4 flex flex-col items-center justify-center bg-white">
                        <div className="grid grid-cols-3 gap-2 w-full mb-6">
                            <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden relative">
                                <img src={photos.front} className="w-full h-full object-cover" />
                                <span className="absolute bottom-1 left-1 text-[10px] bg-black/50 text-white px-1 rounded">Front</span>
                            </div>
                            <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden relative">
                                <img src={photos.left} className="w-full h-full object-cover" />
                                <span className="absolute bottom-1 left-1 text-[10px] bg-black/50 text-white px-1 rounded">Left</span>
                            </div>
                            <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden relative">
                                <img src={photos.right} className="w-full h-full object-cover" />
                                <span className="absolute bottom-1 left-1 text-[10px] bg-black/50 text-white px-1 rounded">Right</span>
                            </div>
                        </div>
                        <div className="flex flex-col gap-3 w-full">
                            <Button onClick={confirmPhotos} className="w-full h-10 text-sm flex items-center justify-center gap-2">
                                <Check size={16} /> Confirm Photos
                            </Button>
                            <button onClick={retakeAll} className="text-sm text-gray-500 hover:text-gray-800 flex items-center justify-center gap-2">
                                <RefreshCw size={14} /> Retake All
                            </button>
                        </div>
                    </div>
                )}
            </div>
            {error && <p className="text-red-500 text-xs mt-2 text-center">{error}</p>}
        </div>
    );
};


// --- Select ---
interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
    label?: string;
}

export const Select: React.FC<SelectProps> = ({ label, children, className = '', ...props }) => {
    return (
      <div className="w-full mb-4">
        {label && <label className="mb-2 block text-sm font-semibold text-ink">{label}</label>}
        <div className="relative">
            <select 
            className={`h-[52px] w-full appearance-none rounded-input border border-transparent bg-surface-2 px-4 text-ink transition-all focus:border-brand-deep focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-deep/15 ${className}`}
            {...props}
            >
            {children}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-slate-500">
                <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
            </div>
        </div>
      </div>
    );
};

// --- Card ---
interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

export const Card: React.FC<CardProps> = ({ children, className = '', onClick }) => {
  return (
    <div 
      onClick={onClick}
      // White with a Pebble hairline unless the caller sets its own background or
      // border colour (two utilities for the same property would fight).
      className={`rounded-card border p-5 ${/(^|\s)border-[a-z]/.test(className) ? '' : 'border-line'} ${/(^|\s)bg-/.test(className) ? '' : 'bg-white'} ${onClick ? 'cursor-pointer transition-colors hover:border-brand' : ''} ${className}`}
    >
      {children}
    </div>
  );
};

// --- Badges ---
export const Badge: React.FC<{ type: 'verified' | 'gold' | 'team' }> = ({ type }) => {
  if (type === 'verified') {
    return (
      <span className="inline-flex items-center px-2 py-1 rounded-lg text-xs font-medium bg-green-100 text-success">
        <ShieldCheck size={12} className="mr-1" /> Verified
      </span>
    );
  }
  if (type === 'gold') {
    return (
      <span className="inline-flex items-center px-2 py-1 rounded-lg text-xs font-medium bg-yellow-100 text-yellow-700">
        <Crown size={12} className="mr-1" /> Gold Verified
      </span>
    );
  }
  if (type === 'team') {
    return (
      <span className="inline-flex items-center px-2 py-1 rounded-lg text-xs font-medium bg-orange-100 text-warning">
        <Users size={12} className="mr-1" /> Team Parent
      </span>
    );
  }
  return null;
};

// --- Status Chip ---
export const StatusChip: React.FC<{ status: string }> = ({ status }) => {
  let colorClass = "bg-gray-100 text-gray-600";
  let label = status.replace(/_/g, ' ');

  if (['driver_assigned', 'driver_arrived_at_pickup'].includes(status)) {
    colorClass = "bg-brand/15 text-brand-deep";
  } else if (['child_picked_up'].includes(status)) {
    colorClass = "bg-green-100 text-success";
  } else if (['searching_driver'].includes(status)) {
    colorClass = "bg-orange-100 text-warning animate-pulse";
  }

  return (
    <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${colorClass}`}>
      {label}
    </span>
  );
};


// --- Modal ---
// Rendered into document.body so it is always centred on the viewport: a
// fixed element inside a blurred/transformed panel would otherwise be
// positioned relative to that panel instead.
interface ModalProps {
    open: boolean;
    onClose?: () => void;
    labelledBy?: string;
    maxWidth?: string;
    children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({ open, onClose, labelledBy, maxWidth = 'max-w-md', children }) => {
    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose?.(); };
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', onKey);
        return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', onKey); };
    }, [open, onClose]);

    if (!open) return null;
    return createPortal(
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby={labelledBy}
            onMouseDown={(event) => { if (event.target === event.currentTarget) onClose?.(); }}
        >
            <div className={`max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl`}>{children}</div>
        </div>,
        document.body
    );
};

interface ConfirmModalProps {
    open: boolean;
    title: string;
    body?: React.ReactNode;
    confirmLabel: string;
    tone?: 'primary' | 'danger';
    busy?: boolean;
    busyLabel?: string;
    error?: string | null;
    onConfirm: () => void;
    onClose: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({ open, title, body, confirmLabel, tone = 'primary', busy = false, busyLabel, error, onConfirm, onClose }) => (
    <Modal open={open} onClose={busy ? undefined : onClose} labelledBy="confirm-modal-title">
        <h2 id="confirm-modal-title" className="text-lg font-bold text-slate-950">{title}</h2>
        {body && <div className="mt-3 text-sm leading-6 text-slate-600">{body}</div>}
        {error && <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} disabled={busy} className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
            <button type="button" onClick={onConfirm} disabled={busy} className={`rounded-full px-5 py-2.5 text-sm font-semibold text-ink disabled:opacity-60 ${tone === 'danger' ? 'bg-red-600 hover:bg-red-700' : 'bg-brand hover:brightness-95'}`}>
                {busy ? busyLabel || 'Working...' : confirmLabel}
            </button>
        </div>
    </Modal>
);
