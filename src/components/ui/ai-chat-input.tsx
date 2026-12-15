import * as React from "react";
import { useRef, useState, useEffect, useCallback } from "react";
import { BookOpen, FileText, GraduationCap, Paperclip } from "lucide-react";
import { cn } from "../../lib/utils";
import "../../styles/ai-chat-input.css";

// ----------------------------------------------------------------------
// Transition Physics
// ----------------------------------------------------------------------
const SPRING_TRANSITION =
  "max-width 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275), height 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275), border-radius 0.35s cubic-bezier(0.175, 0.885, 0.32, 1.275)";
const SMOOTH_HEIGHT_TRANSITION =
  "max-width 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275), height 0.15s ease-out, border-radius 0.35s cubic-bezier(0.175, 0.885, 0.32, 1.275)";

// ----------------------------------------------------------------------
// Types
// ----------------------------------------------------------------------
export interface ExternalAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
  status?: "lendo" | "pronto" | "erro";
  parcial?: boolean;
  previewUrl?: string;
}

interface GalleryPreviewItem {
  id: string;
  name: string;
  url: string;
  width?: number;
  height?: number;
}

export interface PromptInputProps {
  onSubmit?: (
    value: string,
    meta: { model: string; effort: string }
  ) => void;
  onFilesSelected?: (files: FileList | File[]) => void;
  onRemoveExternalAttachment?: (id: string) => void;
  onStopGenerating?: () => void;
  onVoiceStateChange?: (recording: boolean, level: number) => void;
  onVoiceError?: (message: string) => void;
  externalAttachments?: ExternalAttachment[];
  accept?: string;
  placeholder?: string;
  className?: string;
  models?: string[];
  efforts?: string[];
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  isBusy?: boolean;
  isTouch?: boolean;
  notice?: string;
  onDismissNotice?: () => void;
  defaultExpanded?: boolean;
  fullWidth?: boolean;
}

function formatShortBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ----------------------------------------------------------------------
// Sub-components
// ----------------------------------------------------------------------
function MorphingText({ text }: { text: string }) {
  const [width, setWidth] = useState<number | "auto">("auto");
  const spanRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (spanRef.current) {
      const measured = Math.ceil(spanRef.current.getBoundingClientRect().width);
      setWidth(measured + 6);
    }
  }, [text]);

  return (
    <span
      className="ac-morph-wrap"
      style={{ width: typeof width === "number" ? `${width}px` : "auto" }}
    >
      <span ref={spanRef} className="ac-morph-measure" aria-hidden="true">
        {text}
      </span>
      <span key={text} className="ac-morph-live">
        {text}
      </span>
    </span>
  );
}

function ModeIcon({ model }: { model: string }) {
  if (model.includes("Plano")) return <GraduationCap size={14} strokeWidth={1.8} aria-hidden="true" />;
  if (model.includes("Prova")) return <FileText size={14} strokeWidth={1.8} aria-hidden="true" />;
  if (model.includes("Resumo")) return <BookOpen size={14} strokeWidth={1.8} aria-hidden="true" />;
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 1.75L13.5 4.9V11.1L8 14.25L2.5 11.1V4.9L8 1.75Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M8 8V14.25M8 8L13.5 4.9M8 8L2.5 4.9"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
        opacity="0.7"
      />
    </svg>
  );
}

function ArrowUpIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path
        d="M7 12V2M7 2L2.5 6.5M7 2L11.5 6.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MicIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <rect x="5" y="1" width="4" height="7" rx="2" stroke="currentColor" strokeWidth="1.55" />
      <path
        d="M2.75 6.5V7a4.25 4.25 0 0 0 8.5 0v-.5M7 11.25V13"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
      />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" fill="currentColor" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path d="M7 2.5V11.5M2.5 7H11.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="9" height="9" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path d="M2.5 2.5L11.5 11.5M11.5 2.5L2.5 11.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

function DynamicBarsIcon({ level }: { level: string }) {
  const isMediumOrHigh = level === "Equilibrado" || level === "Aprofundado" || level === "Medium" || level === "Max Effort";
  const isHigh = level === "Aprofundado" || level === "Max Effort";

  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <rect x="1.5" y="8" width="2.5" height="4.5" rx="1" fill="currentColor" opacity={1} />
      <rect
        x="5.75"
        y="5"
        width="2.5"
        height="7.5"
        rx="1"
        fill="currentColor"
        style={{ transition: "opacity 260ms ease" }}
        opacity={isMediumOrHigh ? 1 : 0.3}
      />
      <rect
        x="10"
        y="2"
        width="2.5"
        height="10.5"
        rx="1"
        fill="currentColor"
        style={{ transition: "opacity 260ms ease" }}
        opacity={isHigh ? 1 : 0.3}
      />
    </svg>
  );
}

// ----------------------------------------------------------------------
// Shared-Element Gallery Modal (for image previews)
// ----------------------------------------------------------------------
function AttachmentGalleryModal({
  attachment,
  originRect,
  onClose,
}: {
  attachment: GalleryPreviewItem;
  originRect: DOMRect;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<"opening" | "open" | "closing">("opening");
  const [targetRect, setTargetRect] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
    radius: number;
  } | null>(null);

  useEffect(() => {
    const maxW = Math.min(window.innerWidth * 0.86, 560);
    const maxH = Math.min(window.innerHeight * 0.78, 720);
    const naturalW = attachment.width || 800;
    const naturalH = attachment.height || 600;
    const scale = Math.min(maxW / naturalW, maxH / naturalH, 1.6);
    const width = naturalW * scale;
    const height = naturalH * scale;

    setTargetRect({
      top: (window.innerHeight - height) / 2,
      left: (window.innerWidth - width) / 2,
      width,
      height,
      radius: 20,
    });

    const raf = requestAnimationFrame(() => setPhase("open"));
    return () => cancelAnimationFrame(raf);
  }, [attachment]);

  const handleClose = useCallback(() => setPhase("closing"), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [handleClose]);

  const isOpen = phase === "open";
  const isClosing = phase === "closing";

  const geometry =
    isOpen && targetRect
      ? targetRect
      : {
          top: originRect.top,
          left: originRect.left,
          width: originRect.width,
          height: originRect.height,
          radius: 12,
        };

  const animEasing = isClosing ? "ease-out" : "cubic-bezier(0.175, 0.885, 0.32, 1.275)";
  const animDur = isClosing ? "0.28s" : "0.42s";

  return (
    <div className="ac-gallery-backdrop" onClick={handleClose} role="dialog" aria-modal="true" aria-label={attachment.name}>
      <div className="ac-gallery-scrim" style={{ opacity: isOpen ? 1 : 0 }} />
      <div
        className="ac-gallery-frame"
        style={{
          top: geometry.top,
          left: geometry.left,
          width: geometry.width,
          height: geometry.height,
          borderRadius: geometry.radius,
          transition: `top ${animDur} ${animEasing}, left ${animDur} ${animEasing}, width ${animDur} ${animEasing}, height ${animDur} ${animEasing}, border-radius ${animDur} ${animEasing}`,
          boxShadow: isOpen ? "0 24px 60px -12px rgba(0,0,0,0.65)" : "none",
        }}
        onTransitionEnd={() => {
          if (phase === "closing") onClose();
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <img src={attachment.url} alt={attachment.name} draggable={false} />
      </div>
      <button
        type="button"
        onClick={handleClose}
        className="ac-gallery-close"
        style={{
          opacity: isOpen ? 1 : 0,
          transform: isOpen ? "scale(1)" : "scale(0.75)",
          pointerEvents: isOpen ? "auto" : "none",
        }}
        aria-label="Fechar visualização"
      >
        <CloseIcon />
      </button>
    </div>
  );
}

// ----------------------------------------------------------------------
// Main Component
// ----------------------------------------------------------------------
export const PromptInput = React.forwardRef<HTMLDivElement, PromptInputProps>(
  (
    {
      onSubmit,
      onFilesSelected,
      onRemoveExternalAttachment,
      onStopGenerating,
      onVoiceStateChange,
      onVoiceError,
      externalAttachments = [],
      accept = ".pdf,.docx,.pptx,.xlsx,.txt,.md,.markdown,.csv,.tsv,.json,.log",
      placeholder = "Pergunte à AURA, peça um plano de aula ou anexe um PDF...",
      className,
      models = ["AURA Pedagógica", "Plano de Aula", "Criar Prova", "Resumo & Estudo"],
      efforts = ["Rápido", "Equilibrado", "Aprofundado"],
      defaultValue = "",
      value: controlledValue,
      onChange,
      disabled = false,
      isBusy = false,
      isTouch = false,
      notice,
      onDismissNotice,
      defaultExpanded = false,
      fullWidth = false,
    },
    ref
  ) => {
    const [expanded, setExpanded] = useState(defaultExpanded);
    const [isSmoothResize, setIsSmoothResize] = useState(false);
    const [localValue, setLocalValue] = useState(defaultValue);
    const [selectedModel, setSelectedModel] = useState(models[0]);
    const [effortIndex, setEffortIndex] = useState(1);
    const [isModelSelectOpen, setIsModelSelectOpen] = useState(false);
    const [isDragOver, setIsDragOver] = useState(false);
    const [activeGallery, setActiveGallery] = useState<{
      item: GalleryPreviewItem;
      rect: DOMRect;
    } | null>(null);

    // Voice recording + live 5-bar Web Audio visualizer
    const [isRecording, setIsRecording] = useState(false);
    const [audioData, setAudioData] = useState<number[]>([0, 0, 0, 0, 0]);

    const streamRef = useRef<MediaStream | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const rafRef = useRef<number | null>(null);
    const recognitionRef = useRef<any>(null);
    const isRecordingRef = useRef(false);

    const [hoverStyle, setHoverStyle] = useState({
      opacity: 0,
      top: 0,
      height: 36,
      transition: "none",
    });

    const [containerHeight, setContainerHeight] = useState(124);
    const [textareaHeight, setTextareaHeight] = useState(64);

    const isControlled = controlledValue !== undefined;
    const value = isControlled ? controlledValue : localValue;
    const valueRef = useRef(value);
    valueRef.current = value;

    const hasAttachments = externalAttachments.length > 0;
    const hasReadyAttachment = externalAttachments.some((a) => a.status !== "lendo" && a.status !== "erro");
    const hasValue = value.trim() !== "" || hasReadyAttachment;
    const isExpanded = expanded || hasValue || hasAttachments || isRecording || isModelSelectOpen;

    const textareaRef = useRef<HTMLTextAreaElement | null>(null);
    const internalContainerRef = useRef<HTMLDivElement | null>(null);
    const topFadeRef = useRef<HTMLDivElement | null>(null);
    const bottomFadeRef = useRef<HTMLDivElement | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const setInputValue = useCallback(
      (next: string) => {
        if (!isControlled) setLocalValue(next);
        onChange?.(next);
      },
      [isControlled, onChange]
    );

    const updateFades = useCallback(() => {
      const el = textareaRef.current;
      if (!el) return;
      const { scrollTop, scrollHeight, clientHeight } = el;
      if (topFadeRef.current) {
        topFadeRef.current.style.opacity = Math.min(scrollTop / 18, 1).toString();
      }
      if (bottomFadeRef.current) {
        const bottomScroll = scrollHeight - clientHeight - scrollTop;
        bottomFadeRef.current.style.opacity = Math.min(Math.max(bottomScroll - 8, 0) / 18, 1).toString();
      }
    }, []);

    // Measure textarea height cleanly when expanded
    useEffect(() => {
      const el = textareaRef.current;
      if (!el) return;
      if (!isExpanded) {
        setTextareaHeight(24);
        setContainerHeight(54);
        return;
      }
      el.style.height = "auto";
      const nextTextH = Math.max(48, Math.min(el.scrollHeight, 168));
      el.style.height = `${nextTextH}px`;
      setTextareaHeight(nextTextH);
      setContainerHeight(nextTextH + 64);
      updateFades();
    }, [value, isExpanded, updateFades]);

    // Collapse when clicking outside if empty (unless defaultExpanded), and close dropdown on Escape
    useEffect(() => {
      const handleOutside = (e: MouseEvent) => {
        const target = e.target as Node;
        if (internalContainerRef.current && !internalContainerRef.current.contains(target)) {
          setIsModelSelectOpen(false);
          if (!defaultExpanded && !valueRef.current.trim() && !hasAttachments && !isRecordingRef.current) {
            setIsSmoothResize(false);
            setExpanded(false);
          }
        }
      };
      const handleGlobalKey = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          setIsModelSelectOpen(false);
        }
      };
      document.addEventListener("mousedown", handleOutside);
      document.addEventListener("keydown", handleGlobalKey);
      return () => {
        document.removeEventListener("mousedown", handleOutside);
        document.removeEventListener("keydown", handleGlobalKey);
      };
    }, [defaultExpanded, hasAttachments]);

    const onVoiceStateChangeRef = useRef(onVoiceStateChange);
    useEffect(() => {
      onVoiceStateChangeRef.current = onVoiceStateChange;
    }, [onVoiceStateChange]);

    const stopRecording = useCallback(() => {
      const wasRecording = isRecordingRef.current;
      isRecordingRef.current = false;
      setIsRecording(false);
      setAudioData([0, 0, 0, 0, 0]);
      if (wasRecording) {
        onVoiceStateChangeRef.current?.(false, 0);
      }

      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => undefined);
        audioContextRef.current = null;
      }
    }, []);

    useEffect(() => {
      return () => stopRecording();
    }, [stopRecording]);

    const startRecording = useCallback(async () => {
      if (disabled) return;
      setExpanded(true);
      setIsSmoothResize(false);

      const SpeechRec =
        (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

      if (!SpeechRec) {
        onVoiceError?.("Seu navegador não oferece reconhecimento de voz. Use Chrome ou Edge.");
        return;
      }

      isRecordingRef.current = true;
      setIsRecording(true);
      onVoiceStateChange?.(true, 0.25);

      // Web Audio live 5-bar spectrum
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!isRecordingRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioContextRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);
        const bins = new Uint8Array(analyser.frequencyBinCount);

        const sample = () => {
          if (!isRecordingRef.current) return;
          analyser.getByteFrequencyData(bins);
          const nextBars = [
            bins[2] / 255,
            bins[5] / 255,
            bins[8] / 255,
            bins[12] / 255,
            bins[16] / 255,
          ].map((v) => Math.max(0.14, Math.min(1, v * 1.35)));
          setAudioData(nextBars);
          const avg = nextBars.reduce((a, b) => a + b, 0) / nextBars.length;
          onVoiceStateChange?.(true, avg);
          rafRef.current = requestAnimationFrame(sample);
        };
        rafRef.current = requestAnimationFrame(sample);
      } catch {
        // Fallback subtle wave if mic analyser blocked while SpeechRecognition still runs
        const fallback = () => {
          if (!isRecordingRef.current) return;
          const t = performance.now() / 180;
          const nextBars = [0, 1, 2, 3, 4].map((i) => 0.22 + 0.55 * Math.abs(Math.sin(t + i * 0.85)));
          setAudioData(nextBars);
          rafRef.current = requestAnimationFrame(fallback);
        };
        rafRef.current = requestAnimationFrame(fallback);
      }

      // SpeechRecognition pt-BR
      try {
        const recognition = new SpeechRec();
        recognition.lang = "pt-BR";
        recognition.continuous = true;
        recognition.interimResults = true;
        const initialPrefix = valueRef.current.trim();

        recognition.onresult = (event: any) => {
          let transcript = "";
          for (let i = 0; i < event.results.length; i += 1) {
            transcript += event.results[i][0].transcript;
          }
          const combined = initialPrefix
            ? `${initialPrefix} ${transcript.trim()}`
            : transcript.trim();
          setInputValue(combined);
        };

        recognition.onerror = (event: any) => {
          if (event?.error === "not-allowed") {
            onVoiceError?.("Permissão de microfone negada no navegador.");
          }
          stopRecording();
        };

        recognition.onend = () => {
          if (isRecordingRef.current) stopRecording();
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        onVoiceError?.("Não foi possível iniciar o reconhecimento de voz.");
        stopRecording();
      }
    }, [disabled, onVoiceError, onVoiceStateChange, setInputValue, stopRecording]);

    const handleSend = useCallback(() => {
      if (disabled) return;
      if (isBusy) {
        onStopGenerating?.();
        return;
      }
      if (isRecording) {
        stopRecording();
        return;
      }
      if (!hasValue) {
        void startRecording();
        return;
      }
      onSubmit?.(value, {
        model: selectedModel,
        effort: efforts[effortIndex],
      });
      setIsModelSelectOpen(false);
    }, [
      disabled,
      isBusy,
      isRecording,
      hasValue,
      onStopGenerating,
      stopRecording,
      startRecording,
      onSubmit,
      value,
      selectedModel,
      efforts,
      effortIndex,
    ]);

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Escape") {
        setIsModelSelectOpen(false);
        return;
      }
      if (e.key === "Enter" && !e.shiftKey && !isTouch) {
        e.preventDefault();
        if (hasValue && !isBusy && !disabled) {
          handleSend();
        }
      }
    };

    const handleContainerClick = () => {
      if (!isExpanded) {
        setIsSmoothResize(false);
        setExpanded(true);
      }
      requestAnimationFrame(() => textareaRef.current?.focus());
    };

    const cycleEffort = (e: React.MouseEvent) => {
      e.stopPropagation();
      setEffortIndex((prev) => (prev + 1) % efforts.length);
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      if (!isDragOver) setIsDragOver(true);
    };

    const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      if (e.currentTarget === e.target) setIsDragOver(false);
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragOver(false);
      if (e.dataTransfer.files?.length) {
        setExpanded(true);
        onFilesSelected?.(e.dataTransfer.files);
      }
    };

    return (
      <div
        ref={(node) => {
          internalContainerRef.current = node;
          if (typeof ref === "function") ref(node);
          else if (ref) ref.current = node;
        }}
        className={cn("ac-root", className)}
      >
        {notice && (
          <div className="ac-notice" role="status">
            <span>{notice}</span>
            {onDismissNotice && (
              <button
                type="button"
                className="ac-notice-close"
                onClick={onDismissNotice}
                aria-label="Fechar aviso"
              >
                <CloseIcon />
              </button>
            )}
          </div>
        )}

        <div
          className={cn(
            "ac-shell",
            isExpanded && "ac-shell--expanded",
            isDragOver && "ac-shell--dragover",
            disabled && "ac-shell--disabled"
          )}
          style={{
            maxWidth: fullWidth || isExpanded ? "720px" : "560px",
            height: `${containerHeight}px`,
            transition: isSmoothResize ? SMOOTH_HEIGHT_TRANSITION : SPRING_TRANSITION,
          }}
          onClick={handleContainerClick}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {/* Drop overlay */}
          {isDragOver && (
            <div className="ac-drop-overlay" aria-hidden="true">
              <Paperclip size={15} />
              <span>Solte PDF, Word ou texto para anexar à AURA</span>
            </div>
          )}

          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept={accept}
            multiple
            hidden
            onChange={(e) => {
              if (e.target.files?.length) {
                setExpanded(true);
                onFilesSelected?.(e.target.files);
              }
              e.target.value = "";
            }}
          />

          {/* Slide-up Attachment Tray */}
          {hasAttachments && (
            <div className="ac-attach-tray" onClick={(e) => e.stopPropagation()}>
              {externalAttachments.map((item, idx) =>
                item.previewUrl ? (
                  <button
                    key={item.id}
                    type="button"
                    className="ac-attach-thumb"
                    style={{ animationDelay: `${idx * 35}ms` }}
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setActiveGallery({
                        item: { id: item.id, name: item.name, url: item.previewUrl! },
                        rect,
                      });
                    }}
                    aria-label={`Visualizar ${item.name}`}
                  >
                    <img src={item.previewUrl} alt={item.name} draggable={false} />
                    <span
                      role="button"
                      tabIndex={-1}
                      className="ac-attach-thumb-x"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveExternalAttachment?.(item.id);
                      }}
                      aria-label={`Remover ${item.name}`}
                    >
                      <CloseIcon />
                    </span>
                  </button>
                ) : (
                  <div
                    key={item.id}
                    className="ac-attach-chip"
                    style={{ animationDelay: `${idx * 35}ms` }}
                  >
                    <Paperclip size={13} aria-hidden="true" />
                    <span className="ac-attach-name">{item.name}</span>
                    <span className="ac-attach-meta">
                      {item.status === "lendo"
                        ? "lendo…"
                        : `${formatShortBytes(item.size)}${item.parcial ? " · início" : ""}`}
                    </span>
                    <button
                      type="button"
                      className="ac-attach-remove"
                      onClick={() => onRemoveExternalAttachment?.(item.id)}
                      aria-label={`Remover ${item.name}`}
                    >
                      <CloseIcon />
                    </button>
                  </div>
                )
              )}
            </div>
          )}

          {/* Textarea Row */}
          <div className="ac-input-row">
            {!isExpanded && (
              <button
                type="button"
                className="ac-icon-btn ac-compact-plus"
                aria-label="Anexar arquivo"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
              >
                <PlusIcon />
              </button>
            )}

            <div className="ac-textarea-wrap">
              <div ref={topFadeRef} className="ac-fade ac-fade--top" aria-hidden="true" />
              <textarea
                ref={textareaRef}
                value={value}
                onChange={(e) => {
                  setIsSmoothResize(true);
                  setInputValue(e.target.value);
                  updateFades();
                }}
                onFocus={() => {
                  if (!isExpanded) {
                    setIsSmoothResize(false);
                    setExpanded(true);
                  }
                }}
                onScroll={updateFades}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                rows={1}
                maxLength={6000}
                disabled={disabled}
                aria-label="Mensagem para a AURA"
                className="ac-textarea"
                style={{ height: `${textareaHeight}px` }}
              />
              <div ref={bottomFadeRef} className="ac-fade ac-fade--bottom" aria-hidden="true" />
            </div>

            {!isExpanded && (
              <button
                type="button"
                className={cn("ac-action-btn", isBusy && "ac-action-btn--stop")}
                aria-label={isBusy ? "Parar geração" : "Falar com a AURA"}
                disabled={disabled}
                onClick={(e) => {
                  e.stopPropagation();
                  handleSend();
                }}
              >
                {isBusy ? <StopIcon /> : <MicIcon />}
              </button>
            )}
          </div>

          {/* Expanded Footer Toolbar */}
          {isExpanded && (
            <div className="ac-toolbar" onClick={(e) => e.stopPropagation()}>
              <div className="ac-toolbar-left">
                <button
                  type="button"
                  className="ac-icon-btn"
                  aria-label="Anexar arquivo (PDF, Word, texto)"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <PlusIcon />
                </button>

                {/* Mode Selector */}
                <div className="ac-dropdown-wrap">
                  <button
                    type="button"
                    className={cn("ac-pill-btn", isModelSelectOpen && "is-open")}
                    aria-expanded={isModelSelectOpen}
                    aria-haspopup="listbox"
                    onClick={() => setIsModelSelectOpen((prev) => !prev)}
                  >
                    <ModeIcon model={selectedModel} />
                    <MorphingText text={selectedModel} />
                  </button>

                  {isModelSelectOpen && (
                    <div
                      className="ac-dropdown-menu"
                      role="listbox"
                      aria-label="Modo pedagógico da AURA"
                      onMouseLeave={() =>
                        setHoverStyle((s) => ({ ...s, opacity: 0 }))
                      }
                    >
                      <div
                        className="ac-dropdown-hover"
                        style={{
                          opacity: hoverStyle.opacity,
                          transform: `translateY(${hoverStyle.top}px)`,
                          height: `${hoverStyle.height}px`,
                          transition: hoverStyle.transition,
                        }}
                        aria-hidden="true"
                      />
                      {models.map((m) => (
                        <button
                          key={m}
                          type="button"
                          role="option"
                          aria-selected={selectedModel === m}
                          className={cn(
                            "ac-dropdown-option",
                            selectedModel === m && "is-selected"
                          )}
                          onMouseEnter={(e) => {
                            const el = e.currentTarget;
                            setHoverStyle({
                              opacity: 1,
                              top: el.offsetTop,
                              height: el.offsetHeight,
                              transition:
                                hoverStyle.opacity === 0
                                  ? "opacity 160ms ease"
                                  : "transform 220ms cubic-bezier(0.16,1,0.3,1), opacity 160ms ease",
                            });
                          }}
                          onClick={() => {
                            setSelectedModel(m);
                            setIsModelSelectOpen(false);
                          }}
                        >
                          <ModeIcon model={m} />
                          <span>{m}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Depth / Effort Cycle Button */}
                <button
                  type="button"
                  className="ac-pill-btn ac-effort-btn"
                  onClick={cycleEffort}
                  title={`Profundidade: ${efforts[effortIndex]}`}
                  aria-label={`Profundidade da resposta: ${efforts[effortIndex]}`}
                >
                  <DynamicBarsIcon level={efforts[effortIndex]} />
                  <span className="ac-effort-label">
                    <MorphingText text={efforts[effortIndex]} />
                  </span>
                </button>
              </div>

              <div className="ac-toolbar-right">
                {isRecording && (
                  <div className="ac-voice-bars" aria-live="polite" aria-label="Ouvindo microfone">
                    {audioData.map((bar, i) => (
                      <span
                        key={i}
                        className="ac-voice-bar"
                        style={{ transform: `scaleY(${Math.max(0.18, bar)})` }}
                      />
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  className={cn(
                    "ac-action-btn",
                    hasValue && !isBusy && !isRecording && "ac-action-btn--ready",
                    (isBusy || isRecording) && "ac-action-btn--stop"
                  )}
                  disabled={disabled}
                  aria-label={
                    isBusy
                      ? "Parar geração"
                      : isRecording
                        ? "Parar gravação de voz"
                        : hasValue
                          ? "Enviar mensagem"
                          : "Falar com a AURA"
                  }
                  onClick={handleSend}
                >
                  {isBusy || isRecording ? (
                    <StopIcon />
                  ) : hasValue ? (
                    <ArrowUpIcon />
                  ) : (
                    <MicIcon />
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {activeGallery && (
          <AttachmentGalleryModal
            attachment={activeGallery.item}
            originRect={activeGallery.rect}
            onClose={() => setActiveGallery(null)}
          />
        )}
      </div>
    );
  }
);

PromptInput.displayName = "PromptInput";
