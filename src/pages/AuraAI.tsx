import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";

import {
  motion,
  AnimatePresence,
  useReducedMotion,
} from "motion/react";

import { Link } from "react-router-dom";

import {
  MessageCircle,
  FileText,
  BookOpen,
  FilePenLine,
  Folder,
  Settings,
  ArrowLeft,
  ArrowRight,
  Check,
  User,
  WifiOff,
  Search,
  Plus,
  Pencil,
  Trash2,
  Copy,
  Bookmark,
  RotateCcw,
  ChevronDown,
  Volume2,
  VolumeX,
  AlertTriangle,
  PanelLeft,
  X,
} from "lucide-react";

import MeshDriftBackground from "../components/aura/MeshDriftBackground";
import { PromptInput } from "../components/ui/ai-chat-input";

import {
  type AuraState,
} from "../components/NeuralOrb";

import MorphingSquare from "../components/MorphingSquare";

import { renderAuraMarkdown } from "../components/aura-markdown";

import {
  perguntarAura,
  registrarMemoriaAura,
  extrairArquivoAura,
} from "../lib/aura-engine";

import {
  MenuBaixarAura,
  ModalSalvarAura,
  PainelConfigAura,
  PainelItensAura,
} from "../components/AuraPaineis";

import {
  CartaoDocumentoAura,
  PainelDocumentoAura,
} from "../components/PainelDocumentoAura";

import { recortarContextoCriacao, respostaVeioDePedidoDeDocumento, entenderPedidoAtual, descreverEntendimento, ehPedidoDeCriacao, filtrarPerguntasRedundantes, garantirPerguntaDeTema } from "../lib/aura-assistente";

import { detectarDocumento } from "../lib/aura-documento";

import {
  extrairPerguntas,
  type PerguntaAura,
} from "../lib/aura-perguntas";

import {
  montarRespostasDoModelo,
  passosDasPerguntas,
  type PassoAssistente,
} from "../lib/aura-assistente";

import { AssistenteCriacaoAura } from "../components/AssistenteCriacaoAura";

import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../lib/firebase";
import {
  carregarConversasAura,
  limparConversasLocaisAura,
  salvarConversasAura,
} from "../lib/aura-storage";
import { buscarPapel, rotaDoPapel, type Papel } from "../lib/plataforma";

import "../styles/aura-ai.css";

                                                                   
        
                                                                      

interface NavItem {
  id: string;
  label: string;
  icon: typeof MessageCircle;
}

interface Suggestion {
  id: string;
  label: string;
  detail: string;
  icon: typeof BookOpen;
  prompt: string;
}

interface Attachment {
  id: string;
  name: string;
  size: number;
  type: string;
  /** Texto extraído do arquivo (txt, md ou PDF). Vai junto da próxima pergunta. */
  texto?: string;
  /** O arquivo era grande e só o começo do texto foi lido. */
  parcial?: boolean;
  status?: "lendo" | "pronto" | "erro";
}

const ANEXO_TEXTO_MAX_BYTES = 1024 * 1024;
const ANEXO_PDF_MAX_BYTES = 3 * 1024 * 1024;
const ANEXOS_MAX = 3;

function ehArquivoDeTexto(file: File): boolean {
  return (
    /\.(txt|md|markdown|csv|tsv|json|log)$/i.test(
      file.name
    ) ||
    file.type === "text/plain" ||
    file.type === "text/markdown" ||
    file.type === "text/csv" ||
    file.type === "application/json"
  );
}

/** PDF, Word, PowerPoint e Excel: o servidor extrai o texto. */
function ehDocumentoBinario(file: File): boolean {
  return /\.(pdf|docx|pptx|xlsx)$/i.test(
    file.name
  );
}

function motivoNaoSuportado(file: File): string {
  if (/\.(doc|ppt|xls)$/i.test(file.name)) {
    return `${file.name}: é um formato antigo do Office. Salve como .docx, .pptx, .xlsx ou PDF e envie de novo.`;
  }

  if (
    file.type.startsWith("image/") ||
    /\.(png|jpe?g|gif|webp|bmp|heic)$/i.test(
      file.name
    )
  ) {
    return `${file.name}: ainda não leio imagens. Envie o texto, um PDF ou um documento do Word.`;
  }

  return `${file.name}: não consigo ler esse tipo. Aceito PDF, Word (.docx), PowerPoint (.pptx), Excel (.xlsx) e texto (.txt, .md, .csv).`;
}

function arquivoParaBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();

    leitor.onload = () => {
      const resultado = String(leitor.result || "");
      resolve(resultado.slice(resultado.indexOf(",") + 1));
    };

    leitor.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
    leitor.readAsDataURL(file);
  });
}

interface AuraMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  status?: "complete" | "error";
  createdAt: number;
}

interface AuraConversation {
  id: string;
  title: string;
  messages: AuraMessage[];
  updatedAt: number;
}

interface ConversationSummary {
  id: string;
  title: string;
  messageCount: number;
  updatedAt: number;
}

interface SpeechRecognitionResultEvent extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: (() => void) | null;
  onresult:
    | ((event: SpeechRecognitionResultEvent) => void)
    | null;
  onerror:
    | ((event: SpeechRecognitionErrorEvent) => void)
    | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionInstance;
}

interface WindowWithSpeechRecognition extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

                                                                   
                 
                                                                      

const NAV_ITEMS: NavItem[] = [
  {
    id: "chat",
    label: "Chat IA",
    icon: MessageCircle,
  },
  {
    id: "estudos",
    label: "Meus Estudos",
    icon: FileText,
  },
  {
    id: "biblioteca",
    label: "Biblioteca",
    icon: BookOpen,
  },
  {
    id: "provas",
    label: "Provas e Exercícios",
    icon: FilePenLine,
  },
  {
    id: "materiais",
    label: "Materiais",
    icon: Folder,
  },
  {
    id: "config",
    label: "Configurações",
    icon: Settings,
  },
];

const SUGGESTIONS: Suggestion[] = [
  {
    id: "explicar",
    label: "Explique Piaget de forma simples",
    detail: "Conceito traduzido em linguagem clara",
    icon: BookOpen,
    prompt:
      "Explique a teoria de Piaget de forma simples, com um exemplo prático de sala de aula.",
  },
  {
    id: "exercicios",
    label: "Crie 10 questões sobre a BNCC",
    detail: "Banco de questões personalizado",
    icon: FilePenLine,
    prompt:
      "Crie 10 questões de múltipla escolha sobre a BNCC, com gabarito comentado.",
  },
  {
    id: "plano-aula",
    label: "Transforme este texto em um plano de aula",
    detail: "Estrutura pedagógica pronta para aplicar",
    icon: FileText,
    prompt:
      "Transforme o seguinte texto em um plano de aula estruturado: ",
  },
  {
    id: "comparar",
    label: "Compare duas teorias pedagógicas",
    detail: "Análise lado a lado, com aplicações",
    icon: Folder,
    prompt:
      "Compare a pedagogia de Piaget com a de Vygotsky, destacando aplicações práticas.",
  },
];

                                                                   
          
                                                                      

const STORAGE_KEY = "educacube_aura_conversations";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

                                                                   
         
                                                                      

const easePremium = [0.16, 1, 0.3, 1] as const;

                                                                   
          
                                                                      

function generateId(): string {
  return `${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 9)}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function loadStoredConversations(uid?: string | null): AuraConversation[] {
  return carregarConversasAura<AuraConversation>(uid);
}

function saveConversations(
  uid: string | null | undefined,
  conversations: AuraConversation[]
) {
  salvarConversasAura(uid, conversations);
}

function getConversationSummaries(
  conversations: AuraConversation[]
): ConversationSummary[] {
  return conversations
    .map((conversation) => ({
      id: conversation.id,
      title: conversation.title,
      messageCount:
        conversation.messages.length,
      updatedAt: conversation.updatedAt,
    }))
    .sort(
      (a, b) =>
        b.updatedAt - a.updatedAt
    );
}

function createConversationTitle(
  text: string
): string {
  const clean = text
    .replace(/\s+/g, " ")
    .trim();

  if (clean.length <= 48) {
    return clean;
  }

  return `${clean.slice(0, 48)}…`;
}

function stripMarkdown(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " código ")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/#{1,6}\s/g, "")
    .replace(/\[(.*?)\]\(.*?\)/g, "$1")
    .replace(/[-•]\s/g, "")
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function groupHistory(
  items: ConversationSummary[]
) {
  const groups: {
    label: string;
    items: ConversationSummary[];
  }[] = [
    {
      label: "Hoje",
      items: [],
    },
    {
      label: "Ontem",
      items: [],
    },
    {
      label: "Últimos 7 dias",
      items: [],
    },
    {
      label: "Anteriores",
      items: [],
    },
  ];

  for (const item of items) {
    const diffDays = Math.floor(
      (Date.now() - item.updatedAt) /
        DAY
    );

    if (diffDays < 1) {
      groups[0].items.push(item);
    } else if (diffDays < 2) {
      groups[1].items.push(item);
    } else if (diffDays < 7) {
      groups[2].items.push(item);
    } else {
      groups[3].items.push(item);
    }
  }

  return groups.filter(
    (group) => group.items.length > 0
  );
}

const AURA_STATE_LABELS: Record<
  AuraState,
  string
> = {
  idle: "Em espera",
  listening: "Ouvindo",
  sending: "Enviando mensagem",
  thinking: "Processando",
  generating: "Gerando resposta",
  complete: "Resposta concluída",
  speaking: "Falando",
  error: "Ocorreu um erro",
  offline: "Sem conexão",
};

                                                                   
                 
                                                                      

export default function AuraEducacube() {
  const reducedMotion =
    useReducedMotion();

  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const mq = window.matchMedia(
      "(hover: none) and (pointer: coarse)"
    );

    setIsTouch(mq.matches);

    const handler = (
      event: MediaQueryListEvent
    ) => setIsTouch(event.matches);

    if (mq.addEventListener) {
      mq.addEventListener(
        "change",
        handler
      );

      return () =>
        mq.removeEventListener(
          "change",
          handler
        );
    }

    mq.addListener(handler);

    return () =>
      mq.removeListener(handler);
  }, []);

                                                                     
          
                                                                        

  const [
    activeNav,
    setActiveNav,
  ] = useState("chat");

    
                
                           
     
  const [
    sidebarOpen,
    setSidebarOpen,
  ] = useState(false);

  const [
    messages,
    setMessages,
  ] = useState<AuraMessage[]>([]);

  const [
    input,
    setInput,
  ] = useState("");

  const [
    attachments,
    setAttachments,
  ] = useState<Attachment[]>([]);

  const [
    isDragOver,
    setIsDragOver,
  ] = useState(false);

  const [
    auraState,
    setAuraState,
  ] =
    useState<AuraState>("idle");

  const [
    micActive,
    setMicActive,
  ] = useState(false);

  const [
    audioLevel,
    setAudioLevel,
  ] = useState(0);

  const [
    speakingMessageId,
    setSpeakingMessageId,
  ] = useState<string | null>(
    null
  );

  const [
    copiedMessageId,
    setCopiedMessageId,
  ] = useState<string | null>(
    null
  );

  const [
    historySearch,
    setHistorySearch,
  ] = useState("");

  const [usuarioUid, setUsuarioUid] = useState<string | null>(
    () => auth.currentUser?.uid ?? null
  );

  const [usuarioNome, setUsuarioNome] = useState<string>(
    () => auth.currentUser?.displayName || auth.currentUser?.email?.split("@")[0] || ""
  );

  const [usuarioEmail, setUsuarioEmail] = useState<string>(
    () => auth.currentUser?.email || ""
  );

  const [usuarioPapel, setUsuarioPapel] = useState<Papel | null>(null);

  const [confirmandoExclusaoId, setConfirmandoExclusaoId] =
    useState<string | null>(null);

  const [
    conversations,
    setConversations,
  ] = useState<AuraConversation[]>(() =>
    loadStoredConversations(auth.currentUser?.uid ?? null)
  );

  const [
    activeConversationId,
    setActiveConversationId,
  ] = useState<string | null>(
    null
  );

  const [
    isOnline,
    setIsOnline,
  ] = useState(
    typeof navigator !== "undefined"
      ? navigator.onLine
      : true
  );

  const [
    showScrollToLatest,
    setShowScrollToLatest,
  ] = useState(false);

  const [
    editingConversationId,
    setEditingConversationId,
  ] = useState<string | null>(
    null
  );

  const [
    editingConversationTitle,
    setEditingConversationTitle,
  ] = useState("");

  const scrollRef =
    useRef<HTMLDivElement | null>(
      null
    );

  const textareaRef =
    useRef<HTMLTextAreaElement | null>(
      null
    );

  const fileInputRef =
    useRef<HTMLInputElement | null>(
      null
    );

  const pendingAnexosRef = useRef<
    { nome: string; texto: string }[]
  >([]);

  const [anexoAviso, setAnexoAviso] =
    useState("");

  const [avisoVoz, setAvisoVoz] =
    useState("");

  const [assistente, setAssistente] =
    useState<{
      titulo: string;
      subtitulo: string;
      passos: PassoAssistente[];
      previas: Record<string, string>;
      rotuloFinal: string;
      aoConcluir: (
        respostas: Record<string, string>
      ) => void;
    } | null>(null);

  const novaRespostaIdRef = useRef<
    string | null
  >(null);

  const [documentoAberto, setDocumentoAberto] =
    useState<string | null>(null);

  const [docsEditados, setDocsEditados] =
    useState<Record<string, string>>({});

  const [salvarMensagem, setSalvarMensagem] =
    useState<{
      titulo: string;
      conteudo: string;
    } | null>(null);

  const thinkingTimeoutRef =
    useRef<number | null>(null);

  const generatingTimeoutRef =
    useRef<number | null>(null);

  const completeTimeoutRef =
    useRef<number | null>(null);

  const generationTokenRef =
    useRef(0);

  const speechRef =
    useRef<SpeechSynthesisUtterance | null>(
      null
    );

  const recognitionRef =
    useRef<SpeechRecognitionInstance | null>(
      null
    );

  const messagesRef = useRef<AuraMessage[]>(messages);
  messagesRef.current = messages;

  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;

  const pendingTimersRef = useRef<Set<number>>(new Set());

  function scheduleTimeout(fn: () => void, ms: number) {
    const id = window.setTimeout(() => {
      pendingTimersRef.current.delete(id);
      fn();
    }, ms);
    pendingTimersRef.current.add(id);
    return id;
  }

  const [typedLength, setTypedLength] = useState(0);
  const [typingDone, setTypingDone] = useState(false);

  const headlineFull =
    usuarioPapel === "professor"
      ? "Sua mesa de aula, em foco."
      : "Estudo com clareza e método.";

  const headlineAccentRange: [number, number] =
    usuarioPapel === "professor" ? [4, 16] : [0, 6];

  useEffect(() => {
    if (reducedMotion) {
      setTypedLength(headlineFull.length);
      setTypingDone(true);
      return;
    }

    setTypedLength(0);
    setTypingDone(false);

    let index = 0;
    let timerId = 0;
    let cancelled = false;

    const step = () => {
      if (cancelled) return;
      index += 1;
      setTypedLength(index);

      if (index >= headlineFull.length) {
        timerId = window.setTimeout(() => {
          if (!cancelled) setTypingDone(true);
        }, 850);
        return;
      }

      const ch = headlineFull[index - 1];
      const delay = ch === "," ? 130 : ch === " " ? 52 : 34;
      timerId = window.setTimeout(step, delay);
    };

    timerId = window.setTimeout(step, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [headlineFull, reducedMotion]);

  const hasConversation =
    messages.length > 0;

  useEffect(() => {
    let ativo = true;

    const unsub = onAuthStateChanged(auth, (user) => {
      if (!user) {
        limparConversasLocaisAura();
        setUsuarioUid(null);
        setUsuarioNome("");
        setUsuarioEmail("");
        setUsuarioPapel(null);
        setConversations([]);
        messagesRef.current = [];
        setMessages([]);
        setActiveConversationId(null);
        return;
      }

      setUsuarioNome(
        user.displayName || user.email?.split("@")[0] || "Usuário"
      );
      setUsuarioEmail(user.email || "");

      void buscarPapel(user)
        .then((papel) => {
          if (ativo && auth.currentUser?.uid === user.uid) {
            setUsuarioPapel(papel);
          }
        })
        .catch(() => undefined);

      setUsuarioUid((prevUid) => {
        if (prevUid !== user.uid) {
          setConversations(loadStoredConversations(user.uid));
          messagesRef.current = [];
          setMessages([]);
          setActiveConversationId(null);
        }
        return user.uid;
      });
    });

    return () => {
      ativo = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    saveConversations(
      usuarioUid,
      conversations
    );
  }, [usuarioUid, conversations]);

                                                                     
           
                                                                        

  useEffect(() => {
    const goOnline = () => {
      isOnlineRef.current = true;
      setIsOnline(true);

      setAuraState((current) =>
        current === "offline"
          ? "idle"
          : current
      );
    };

    const goOffline = () => {
      isOnlineRef.current = false;
      setIsOnline(false);
      setAuraState("offline");
    };

    window.addEventListener(
      "online",
      goOnline
    );

    window.addEventListener(
      "offline",
      goOffline
    );

    return () => {
      window.removeEventListener(
        "online",
        goOnline
      );

      window.removeEventListener(
        "offline",
        goOffline
      );
    };
  }, []);

                                                                     
                     
                                                                        

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    if (!sidebarOpen) {
      return;
    }

    const previousOverflow =
      document.body.style.overflow;

    const previousPaddingRight =
      document.body.style.paddingRight;

    const scrollbarWidth =
      window.innerWidth -
      document.documentElement.clientWidth;

    document.body.style.overflow = "hidden";

    if (scrollbarWidth > 0) {
      document.body.style.paddingRight =
        `${scrollbarWidth}px`;
    }

    return () => {
      document.body.style.overflow =
        previousOverflow;

      document.body.style.paddingRight =
        previousPaddingRight;
    };
  }, [sidebarOpen]);

                                                                     
                      
                                                                        

  useEffect(() => {
    const element =
      textareaRef.current;

    if (!element) return;

    element.style.height = "auto";

    element.style.height = `${Math.min(
      element.scrollHeight,
      180
    )}px`;
  }, [input]);

                                                                     
                          
                                                                        

  useEffect(() => {
    if (!micActive) {
      setAudioLevel(0);
      return;
    }

    const interval =
      window.setInterval(() => {
        setAudioLevel(
          0.25 +
            Math.random() * 0.75
        );
      }, 120);

    return () =>
      window.clearInterval(
        interval
      );
  }, [micActive]);

                                                                     
            
                                                                        

  useEffect(() => {
    return () => {
      if (
        thinkingTimeoutRef.current
      ) {
        window.clearTimeout(
          thinkingTimeoutRef.current
        );
      }

      if (
        generatingTimeoutRef.current
      ) {
        window.clearTimeout(
          generatingTimeoutRef.current
        );
      }

      if (
        completeTimeoutRef.current
      ) {
        window.clearTimeout(
          completeTimeoutRef.current
        );
      }

      for (const timerId of pendingTimersRef.current) {
        window.clearTimeout(timerId);
      }
      pendingTimersRef.current.clear();

      recognitionRef.current?.abort();

      if (
        typeof window !== "undefined" &&
        "speechSynthesis" in window
      ) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

                                                                     
           
                                                                        

  function isNearBottom(
    element: HTMLDivElement
  ) {
    return (
      element.scrollHeight -
        element.scrollTop -
        element.clientHeight <
      120
    );
  }

  useEffect(() => {
    const element =
      scrollRef.current;

    if (!element) return;

    if (isNearBottom(element)) {
      element.scrollTop =
        element.scrollHeight;

      setShowScrollToLatest(false);
    } else {
      setShowScrollToLatest(true);
    }
  }, [messages, auraState]);

  function handleMessagesScroll() {
    const element =
      scrollRef.current;

    if (!element) return;

    setShowScrollToLatest(
      !isNearBottom(element)
    );
  }

  function scrollToLatest() {
    const element =
      scrollRef.current;

    if (!element) return;

    element.scrollTo({
      top: element.scrollHeight,
      behavior: "smooth",
    });

    setShowScrollToLatest(false);
  }

                                                                     
               
                                                                        

  function clearGenerationTimers() {
    generationTokenRef.current += 1;

    if (
      thinkingTimeoutRef.current
    ) {
      window.clearTimeout(
        thinkingTimeoutRef.current
      );

      thinkingTimeoutRef.current = null;
    }

    if (
      generatingTimeoutRef.current
    ) {
      window.clearTimeout(
        generatingTimeoutRef.current
      );

      generatingTimeoutRef.current = null;
    }

    if (
      completeTimeoutRef.current
    ) {
      window.clearTimeout(
        completeTimeoutRef.current
      );

      completeTimeoutRef.current = null;
    }
  }

  function updateConversationMessages(
    conversationId: string,
    nextMessages: AuraMessage[]
  ) {
    setConversations((previous) =>
      previous.map(
        (conversation) =>
          conversation.id ===
          conversationId
            ? {
                ...conversation,
                messages:
                  nextMessages,
                updatedAt:
                  Date.now(),
              }
            : conversation
      )
    );
  }

  function ensureConversation(
    firstMessage: string
  ): string {
    if (activeConversationId) {
      const existing =
        conversations.find(
          (conversation) =>
            conversation.id ===
            activeConversationId
        );

      if (existing) {
        return existing.id;
      }
    }

    const id = generateId();

    const conversation: AuraConversation =
      {
        id,
        title:
          createConversationTitle(
            firstMessage
          ),
        messages: [],
        updatedAt: Date.now(),
      };

    setConversations(
      (previous) => [
        conversation,
        ...previous,
      ]
    );

    setActiveConversationId(id);

    return id;
  }

  async function appendAssistantResponse(
    conversationId: string,
    token: number,
    promptText: string,
    historyForContext: AuraMessage[]
  ) {
    if (
      token !==
      generationTokenRef.current
    ) {
      return;
    }

    setAuraState("generating");

    try {
      const contexto = recortarContextoCriacao(
        historyForContext.filter(
          (message) =>
            message.status !== "error"
        )
      )
        .map(
          (message) =>
            `${
              message.role === "user"
                ? "Professor"
                : "AURA"
            }: ${message.content}`
        );

      const entendimento =
        descreverEntendimento(
          entenderPedidoAtual(
            historyForContext.filter(
              (message) =>
                message.status !== "error"
            )
          ),
          pendingAnexosRef.current.length >
            0
        );

      const resposta =
        await perguntarAura(
          promptText + entendimento,
          contexto,
          pendingAnexosRef.current
        );

      if (
        token !==
        generationTokenRef.current
      ) {
        return;
      }

      const assistantMessage: AuraMessage =
        {
          id: generateId(),
          role: "assistant",
          content:
            resposta.resposta?.trim() ||
            "Não recebi uma resposta válida agora. Tente novamente.",
          status: "complete",
          createdAt: Date.now(),
        };

      novaRespostaIdRef.current =
        assistantMessage.id;

      const nextMessages = [
        ...messagesRef.current,
        assistantMessage,
      ];
      messagesRef.current = nextMessages;
      setMessages(nextMessages);
      updateConversationMessages(
        conversationId,
        nextMessages
      );

      // Aprende com a troca em segundo plano (ignora comandos e respostas de erro).
      if (resposta.provider !== "memoria" && resposta.resposta?.trim()) {
        // Criações (prova, plano, material) não entram na memória: cada uma começa do zero.
        if (
          !entenderPedidoAtual(
            historyForContext
          )
        ) {
          void registrarMemoriaAura(promptText, resposta.resposta);
        }
      }

      setAuraState("complete");

      completeTimeoutRef.current =
        window.setTimeout(() => {
          if (
            token !==
            generationTokenRef.current
          ) {
            return;
          }

          setAuraState(
            isOnlineRef.current
              ? "idle"
              : "offline"
          );
        }, 900);
    } catch (error) {
      if (
        token !==
        generationTokenRef.current
      ) {
        return;
      }

      console.error(
        "Erro ao consultar a AURA:",
        error
      );

      const errorMessage: AuraMessage =
        {
          id: generateId(),
          role: "assistant",
          content: "",
          status: "error",
          createdAt: Date.now(),
        };

      const nextErrorMessages = [
        ...messagesRef.current,
        errorMessage,
      ];
      messagesRef.current = nextErrorMessages;
      setMessages(nextErrorMessages);
      updateConversationMessages(
        conversationId,
        nextErrorMessages
      );

      setAuraState("error");

      completeTimeoutRef.current =
        window.setTimeout(() => {
          if (
            token !==
            generationTokenRef.current
          ) {
            return;
          }

          setAuraState(
            isOnlineRef.current
              ? "idle"
              : "offline"
          );
        }, 1200);
    }
  }

  function runGeneration(
    conversationId: string,
    promptText: string,
    historyForContext: AuraMessage[]
  ) {
    clearGenerationTimers();

    const token =
      generationTokenRef.current;

    setAuraState("thinking");

    void appendAssistantResponse(
      conversationId,
      token,
      promptText,
      historyForContext
    );
  }

                                                                     
         
                                                                        

  function abrirPerguntasDoModelo(
    perguntas: PerguntaAura[]
  ) {
    const passos =
      passosDasPerguntas(perguntas);

    setAssistente({
      titulo:
        "A AURA precisa de alguns detalhes",
      subtitulo:
        "Responda para ela continuar.",
      passos,
      previas: {},
      rotuloFinal: "Continuar",
      aoConcluir: (respostas) => {
        setAssistente(null);

        sendMessage(
          montarRespostasDoModelo(
            passos,
            respostas
          )
        );
      },
    });
  }

  function sendMessage(text: string) {
    const prontos = attachments.filter(
      (a) =>
        a.status === "pronto" && a.texto
    );

    // Só o arquivo, sem texto: pede um resumo.
    const trimmed =
      text.trim() ||
      (prontos.length > 0
        ? "Leia o arquivo anexado e faça um resumo com os pontos principais."
        : "");

    if (
      !trimmed ||
      !isOnline ||
      attachments.some(
        (a) => a.status === "lendo"
      )
    ) {
      return;
    }

    clearGenerationTimers();

    if (micActive) {
      stopMicrophone();
    }

    const conversationId =
      ensureConversation(
        trimmed
      );

    const userMessage: AuraMessage =
      {
        id: generateId(),
        role: "user",
        content:
          prontos.length > 0
            ? `${trimmed}\n\n📎 ${prontos
                .map((a) => a.name)
                .join(", ")}`
            : trimmed,
        createdAt: Date.now(),
      };

    const historySnapshot = [
      ...messagesRef.current,
      userMessage,
    ];
    messagesRef.current = historySnapshot;
    setMessages(historySnapshot);
    updateConversationMessages(
      conversationId,
      historySnapshot
    );

    // Pedido novo de criação, sem arquivo novo e sem citar o arquivo: não reaproveita anexos antigos.
    if (
      prontos.length === 0 &&
      ehPedidoDeCriacao(trimmed) &&
      !/\b(arquivo|anexo|anexad[oa]s?|document[oa]|texto|pdf|enviei|mandei|acima)\b/i.test(
        trimmed
      )
    ) {
      pendingAnexosRef.current = [];
    }

    // O documento acompanha a conversa: perguntas seguintes ainda "enxergam" o arquivo.
    if (prontos.length > 0) {
      pendingAnexosRef.current =
        prontos.map((a) => ({
          nome: a.name,
          texto: a.texto as string,
        }));
    }

    setInput("");
    setAttachments([]);
    setAnexoAviso("");

    runGeneration(
      conversationId,
      trimmed,
      historySnapshot
    );
  }

  function handleKeyDown(
    event: KeyboardEvent<HTMLTextAreaElement>
  ) {
    const isTouchDevice =
      typeof window !== "undefined" &&
      window.matchMedia(
        "(hover: none) and (pointer: coarse)"
      ).matches;

    if (isTouchDevice) {
      if (
        event.key === "Enter" &&
        (event.metaKey || event.ctrlKey)
      ) {
        event.preventDefault();
        sendMessage(input);
      }

      return;
    }

    if (
      event.key === "Enter" &&
      !event.shiftKey
    ) {
      event.preventDefault();

      sendMessage(input);
    }
  }

  function handleGlobalKeyDown(
    event: KeyboardEvent<HTMLDivElement>
  ) {
    if (event.key === "Escape") {
      if (sidebarOpen) {
        setSidebarOpen(false);
      }

      if (micActive) {
        stopMicrophone();
      }

      if (editingConversationId) {
        cancelRename();
      }
    }
  }

                                                                     
         
                                                                        

  function handleStopGenerating() {
    clearGenerationTimers();

    setAuraState(
      isOnline ? "idle" : "offline"
    );
  }

                                                                     
          
                                                                        

  function addFiles(
    fileList: FileList | null
  ) {
    if (!fileList) return;

    setAnexoAviso("");

    const aceitos: Attachment[] = [];
    const leituras: Promise<void>[] = [];
    const avisos: string[] = [];

    let vagas = ANEXOS_MAX - attachments.length;

    for (const file of Array.from(fileList)) {
      if (vagas <= 0) {
        avisos.push(
          `Máximo de ${ANEXOS_MAX} arquivos por mensagem.`
        );
        break;
      }

      const texto = ehArquivoDeTexto(file);
      const binario =
        ehDocumentoBinario(file);

      if (!texto && !binario) {
        avisos.push(
          motivoNaoSuportado(file)
        );
        continue;
      }

      const limite = binario
        ? ANEXO_PDF_MAX_BYTES
        : ANEXO_TEXTO_MAX_BYTES;

      if (file.size > limite) {
        avisos.push(
          `${file.name}: passa de ${
            binario ? "3 MB" : "1 MB"
          }.`
        );
        continue;
      }

      const id = generateId();

      aceitos.push({
        id,
        name: file.name,
        size: file.size,
        type: file.type,
        status: "lendo",
      });

      vagas -= 1;

      leituras.push(
        (async () => {
          try {
            let parcial = false;

            let conteudo = "";

            if (binario) {
              const lido =
                await extrairArquivoAura(
                  file.name,
                  await arquivoParaBase64(
                    file
                  )
                );

              conteudo = lido.texto;
              parcial = lido.cortado;
            } else {
              conteudo = await file.text();
            }

            if (!conteudo.trim()) {
              throw new Error(
                "O arquivo está vazio."
              );
            }

            setAttachments((previous) =>
              previous.map((a) =>
                a.id === id
                  ? {
                      ...a,
                      texto: conteudo,
                      parcial,
                      status: "pronto",
                    }
                  : a
              )
            );
          } catch (erro) {
            setAttachments((previous) =>
              previous.filter(
                (a) => a.id !== id
              )
            );

            setAnexoAviso(
              `${file.name}: ${
                erro instanceof Error
                  ? erro.message
                  : "não consegui ler."
              }`
            );
          }
        })()
      );
    }

    if (avisos.length > 0) {
      setAnexoAviso(avisos.join(" "));
    }

    if (aceitos.length > 0) {
      setAttachments((previous) => [
        ...previous,
        ...aceitos,
      ]);

      void Promise.all(leituras);
    }
  }

  function handleFileInputChange(
    event: ChangeEvent<HTMLInputElement>
  ) {
    addFiles(event.target.files);

    event.target.value = "";
  }

  function handleDrop(
    event: DragEvent<HTMLDivElement>
  ) {
    event.preventDefault();

    setIsDragOver(false);

    addFiles(event.dataTransfer.files);
  }

  function handleDragOver(
    event: DragEvent<HTMLDivElement>
  ) {
    event.preventDefault();
    setIsDragOver(true);
  }

  function handleDragLeave(
    event: DragEvent<HTMLDivElement>
  ) {
    event.preventDefault();
    setIsDragOver(false);
  }

  function removeAttachment(id: string) {
    setAttachments((previous) =>
      previous.filter(
        (file) => file.id !== id
      )
    );
  }

                                                                     
               
                                                                        

  function stopMicrophone() {
    try {
      recognitionRef.current?.stop();
    } catch {
                        
    }

    recognitionRef.current = null;

    setMicActive(false);
    setAudioLevel(0);

    setAuraState(
      isOnlineRef.current ? "idle" : "offline"
    );
  }

  function startMicrophone() {
    if (!isOnlineRef.current) return;

    const speechWindow =
      window as WindowWithSpeechRecognition;

    const Recognition =
      speechWindow.SpeechRecognition ||
      speechWindow.webkitSpeechRecognition;

    if (!Recognition) {
      setAvisoVoz(
        "Seu navegador não oferece reconhecimento de voz. Tente usar o Google Chrome ou Edge."
      );

      return;
    }

    setAvisoVoz("");

    if (recognitionRef.current) {
      stopMicrophone();
      return;
    }

    const recognition = new Recognition();

    recognition.lang = "pt-BR";
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onstart = () => {
      recognitionRef.current = recognition;

      setMicActive(true);
      setAuraState("listening");
    };

    recognition.onresult = (event) => {
      let finalTranscript = "";

      for (
        let i = event.resultIndex;
        i < event.results.length;
        i += 1
      ) {
        if (event.results[i].isFinal) {
          finalTranscript +=
            event.results[i][0].transcript;
        }
      }

      const cleanTranscript =
        finalTranscript.trim();

      if (!cleanTranscript) return;

      setInput((previous) => {
        const separator = previous.trim()
          ? " "
          : "";

        return `${previous}${separator}${cleanTranscript}`;
      });
    };

    recognition.onerror = () => {
      recognitionRef.current = null;

      setMicActive(false);
      setAudioLevel(0);

      setAuraState(
        isOnlineRef.current ? "idle" : "offline"
      );
    };

    recognition.onend = () => {
      recognitionRef.current = null;

      setMicActive(false);
      setAudioLevel(0);

      setAuraState(
        isOnlineRef.current ? "idle" : "offline"
      );
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;

      setMicActive(false);

      setAuraState(
        isOnlineRef.current ? "idle" : "offline"
      );
    }
  }

  function toggleMic() {
    if (micActive) {
      stopMicrophone();
    } else {
      startMicrophone();
    }
  }

                                                                     
           
                                                                        

  function toggleSpeak(message: AuraMessage) {
    if (
      typeof window === "undefined" ||
      !("speechSynthesis" in window)
    ) {
      setAvisoVoz(
        "Seu navegador não oferece leitura em voz alta."
      );

      return;
    }

    setAvisoVoz("");

    if (speakingMessageId === message.id) {
      window.speechSynthesis.cancel();

      speechRef.current = null;

      setSpeakingMessageId(null);

      setAuraState(
        isOnlineRef.current ? "idle" : "offline"
      );

      return;
    }

    window.speechSynthesis.cancel();

    const isIOS =
      typeof navigator !== "undefined" &&
      /iPad|iPhone|iPod/.test(
        navigator.userAgent
      );

    if (isIOS) {
      const warmup =
        new SpeechSynthesisUtterance("");

      warmup.volume = 0;

      window.speechSynthesis.speak(
        warmup
      );
    }

    const utterance =
      new SpeechSynthesisUtterance(
        stripMarkdown(message.content)
      );

    utterance.lang = "pt-BR";
    utterance.rate = 0.95;
    utterance.pitch = 1;

    utterance.onstart = () => {
      setSpeakingMessageId(message.id);
      setAuraState("speaking");
    };

    utterance.onend = () => {
      setSpeakingMessageId(null);
      speechRef.current = null;

      setAuraState(
        isOnlineRef.current ? "idle" : "offline"
      );
    };

    utterance.onerror = () => {
      setSpeakingMessageId(null);
      speechRef.current = null;

      setAuraState(
        isOnlineRef.current ? "idle" : "offline"
      );
    };

    speechRef.current = utterance;

    window.speechSynthesis.speak(
      utterance
    );
  }

                                                                     
         
                                                                        

  async function copyMessage(
    message: AuraMessage
  ) {
    try {
      await navigator.clipboard.writeText(
        message.content
      );

      setCopiedMessageId(message.id);

      scheduleTimeout(() => {
        setCopiedMessageId((current) =>
          current === message.id
            ? null
            : current
        );
      }, 1600);
    } catch {
      try {
        const textarea =
          document.createElement(
            "textarea"
          );

        textarea.value =
          message.content;

        textarea.style.position =
          "fixed";

        textarea.style.opacity = "0";

        document.body.appendChild(
          textarea
        );

        textarea.select();

        document.execCommand(
          "copy"
        );

        textarea.remove();

        setCopiedMessageId(
          message.id
        );

        scheduleTimeout(() => {
          setCopiedMessageId(
            (current) =>
              current === message.id
                ? null
                : current
          );
        }, 1600);
      } catch {
                                
      }
    }
  }

                                                                     
               
                                                                        

  function regenerate(messageId: string) {
    const index = messages.findIndex(
      (message) =>
        message.id === messageId
    );

    if (index === -1) return;

    const previousUser = [...messages]
      .slice(0, index)
      .reverse()
      .find(
        (message) =>
          message.role === "user"
      );

    if (!previousUser) return;

    if (!activeConversationId) return;

    clearGenerationTimers();

    const updatedMessages =
      messages.filter(
        (message) =>
          message.id !== messageId
      );

    messagesRef.current = updatedMessages;
    setMessages(updatedMessages);

    updateConversationMessages(
      activeConversationId,
      updatedMessages
    );

    runGeneration(
      activeConversationId,
      previousUser.content,
      updatedMessages
    );
  }

  function retryLastMessage() {
    const lastUserMessage = [...messages]
      .reverse()
      .find(
        (message) =>
          message.role === "user"
      );

    if (
      !lastUserMessage ||
      !activeConversationId
    ) {
      return;
    }

    clearGenerationTimers();

    runGeneration(
      activeConversationId,
      lastUserMessage.content,
      messages
    );
  }

                                                                     
                  
                                                                        

  function startNewConversation() {
    setDocumentoAberto(null);
    setDocsEditados({});
    setActiveNav("chat");

    pendingAnexosRef.current = [];

    clearGenerationTimers();

    if (micActive) {
      stopMicrophone();
    }

    if (
      typeof window !== "undefined" &&
      "speechSynthesis" in window
    ) {
      window.speechSynthesis.cancel();
    }

    speechRef.current = null;

    messagesRef.current = [];
    setMessages([]);
    setInput("");
    setAttachments([]);
    setActiveConversationId(null);
    setSpeakingMessageId(null);
    setCopiedMessageId(null);

    setEditingConversationId(null);
    setEditingConversationTitle("");

    setAuraState(
      isOnline ? "idle" : "offline"
    );

    setSidebarOpen(false);
  }

  function openConversation(id: string) {
    setDocumentoAberto(null);
    setActiveNav("chat");

    pendingAnexosRef.current = [];

    clearGenerationTimers();

    const conversation =
      conversations.find(
        (item) => item.id === id
      );

    if (!conversation) return;

    if (
      typeof window !== "undefined" &&
      "speechSynthesis" in window
    ) {
      window.speechSynthesis.cancel();
    }

    setActiveConversationId(id);
    messagesRef.current = conversation.messages;
    setMessages(
      conversation.messages
    );
    setInput("");
    setAttachments([]);
    setSpeakingMessageId(null);
    setCopiedMessageId(null);

    setAuraState(
      isOnline ? "idle" : "offline"
    );

    setSidebarOpen(false);

    scheduleTimeout(() => {
      const element =
        scrollRef.current;

      if (!element) return;

      element.scrollTop =
        element.scrollHeight;
    }, 50);
  }

                                                                     
           
                                                                        

  function startRenameConversation(
    event: MouseEvent,
    conversation: ConversationSummary
  ) {
    event.stopPropagation();

    setEditingConversationId(
      conversation.id
    );

    setEditingConversationTitle(
      conversation.title
    );
  }

  function cancelRename() {
    setEditingConversationId(null);
    setEditingConversationTitle("");
  }

  function saveRenameConversation(
    id: string
  ) {
    const title =
      editingConversationTitle.trim();

    if (!title) {
      cancelRename();
      return;
    }

    setConversations((previous) =>
      previous.map((conversation) =>
        conversation.id === id
          ? {
              ...conversation,
              title,
              updatedAt: Date.now(),
            }
          : conversation
      )
    );

    cancelRename();
  }

  function handleRenameKeyDown(
    event: KeyboardEvent<HTMLInputElement>,
    id: string
  ) {
    if (event.key === "Enter") {
      event.preventDefault();
      saveRenameConversation(id);
    }

    if (event.key === "Escape") {
      cancelRename();
    }
  }

                                                                     
           
                                                                        

  function confirmarExcluirConversa(
    event: MouseEvent,
    id: string
  ) {
    event.stopPropagation();

    setConfirmandoExclusaoId(null);

    setConversations((previous) =>
      previous.filter(
        (item) => item.id !== id
      )
    );

    if (
      activeConversationId === id
    ) {
      clearGenerationTimers();

      setActiveConversationId(null);
      messagesRef.current = [];
      setMessages([]);

      setAuraState(
        isOnlineRef.current ? "idle" : "offline"
      );
    }
  }

                                                                     
               
                                                                        

  function tituloDaMensagem(
    mensagem: AuraMessage
  ): string {
    const indice = messages.findIndex(
      (m) => m.id === mensagem.id
    );

    const pergunta = messages
      .slice(0, Math.max(indice, 0))
      .reverse()
      .find((m) => m.role === "user");

    return (
      pergunta?.content ||
      extrairPerguntas(mensagem.content)
        .texto
    )
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80);
  }

  const documentoPainel = (() => {
    if (!documentoAberto) return null;

    const mensagem = messages.find(
      (m) => m.id === documentoAberto
    );

    if (!mensagem) return null;

    const original = extrairPerguntas(
      mensagem.content
    ).texto;

    const detectado =
      detectarDocumento(original);

    return {
      id: mensagem.id,
      titulo:
        detectado?.titulo ||
        tituloDaMensagem(mensagem),
      conteudo:
        docsEditados[mensagem.id] ?? original,
    };
  })();

  function abrirSalvar(
    mensagem: AuraMessage
  ) {
    const indice = messages.findIndex(
      (m) => m.id === mensagem.id
    );

    const pergunta = messages
      .slice(0, Math.max(indice, 0))
      .reverse()
      .find((m) => m.role === "user");

    const base = (
      pergunta?.content ||
      mensagem.content
    )
      .replace(/\s+/g, " ")
      .trim();

    setSalvarMensagem({
      titulo: base.slice(0, 80),
      conteudo: extrairPerguntas(
        mensagem.content
      ).texto,
    });
  }

  function handleNavigation(id: string) {
    setActiveNav(id);

    if (
      window.innerWidth <= 900
    ) {
      setSidebarOpen(false);
    }
  }

                                                                     
            
                                                                        

  const history = useMemo(
    () =>
      getConversationSummaries(
        conversations
      ),
    [conversations]
  );

  const filteredHistory =
    useMemo(() => {
      const query =
        historySearch
          .trim()
          .toLowerCase();

      if (!query) return history;

      return history.filter(
        (conversation) =>
          conversation.title
            .toLowerCase()
            .includes(query)
      );
    }, [
      history,
      historySearch,
    ]);

  const historyGroups =
    useMemo(
      () =>
        groupHistory(
          filteredHistory
        ),
      [filteredHistory]
    );

  const isBusy =
    auraState === "thinking" ||
    auraState === "generating";

  // Quando a AURA responde com perguntas (bloco aura-perguntas), abre a tela de perguntas.
  useEffect(() => {
    if (isBusy) return;

    const ultima =
      messages[messages.length - 1];

    if (
      !ultima ||
      ultima.role !== "assistant" ||
      novaRespostaIdRef.current !==
        ultima.id
    ) {
      return;
    }

    novaRespostaIdRef.current = null;

    const { perguntas: todas } =
      extrairPerguntas(ultima.content);

    const entendido =
      entenderPedidoAtual(messages);

    const perguntas =
      todas.length > 0
        ? garantirPerguntaDeTema(
            filtrarPerguntasRedundantes(
              todas,
              entendido
            ),
            entendido,
            pendingAnexosRef.current.length >
              0
          )
        : [];

    if (perguntas.length > 0) {
      abrirPerguntasDoModelo(perguntas);
    } else if (todas.length > 0) {
      // Todas as perguntas eram sobre o que o usuário já disse: segue sem perguntar.
      sendMessage(
        "Use o que eu já informei no pedido e decida o restante. Crie agora."
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, isBusy]);

                                                                     
           
                                                                        

  return (
    <div
      className="aura-page"
      onKeyDown={handleGlobalKeyDown}
    >
      <MeshDriftBackground />
      <div className="aura-layout">
        <button
          type="button"
          className={`aura-mobile-overlay ${sidebarOpen ? "is-visible" : ""}`}
          onClick={() => setSidebarOpen(false)}
          aria-label="Fechar menu lateral"
          aria-hidden={!sidebarOpen}
          tabIndex={sidebarOpen ? 0 : -1}
        />

        <aside
          id="aura-sidebar"
          className={`aura-sidebar ${sidebarOpen ? "open" : ""}`}
          aria-label="Navegação da AURA"
        >
          <div className="aura-sidebar-top">
            <div className="aura-brand">
              <div className="aura-brand-mark">
                <img
                  src="/logo-cubeteca.webp"
                  alt=""
                  width={28}
                  height={29}
                  className="aura-brand-logo"
                  decoding="async"
                />
              </div>

              <div className="aura-brand-name">
                <span>
                  Educa<em className="aura-brand-cube">Cube</em>
                </span>
                <b>AURA · Assistente</b>
              </div>
            </div>

            <button
              type="button"
              className="aura-drawer-close"
              onClick={() => setSidebarOpen(false)}
              aria-label="Fechar menu"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="aura-sidebar-top">
            <button
              type="button"
              className="aura-new-chat"
              onClick={startNewConversation}
            >
              <Plus size={16} aria-hidden="true" />
              <span>Nova conversa</span>
            </button>
          </div>

          <nav className="aura-navigation" aria-label="Áreas da AURA">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  className={`aura-nav-item ${active ? "active" : ""}`}
                  aria-current={active ? "page" : undefined}
                  onClick={() => handleNavigation(item.id)}
                >
                  <Icon size={17} strokeWidth={1.75} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="aura-history">
            <div className="aura-history-search">
              <Search size={14} aria-hidden="true" />

              <input
                value={historySearch}
                onChange={(event) => setHistorySearch(event.target.value)}
                placeholder="Buscar conversas"
                aria-label="Buscar conversas"
              />
            </div>

            {historyGroups.length === 0 && (
              <p className="aura-history-empty">
                {historySearch.trim()
                  ? "Nenhuma conversa encontrada."
                  : "Suas conversas com a AURA aparecerão aqui."}
              </p>
            )}

            {historyGroups.map((group) => (
              <div key={group.label}>
                <div className="aura-history-title">{group.label}</div>

                <div className="aura-history-list">
                  {group.items.map((conversation) => {
                    const isEditing = editingConversationId === conversation.id;

                    return (
                      <div
                        key={conversation.id}
                        className={`aura-history-item ${
                          activeConversationId === conversation.id ? "active" : ""
                        }`}
                      >
                        {isEditing ? (
                          <input
                            autoFocus
                            className="aura-history-rename-input"
                            value={editingConversationTitle}
                            onChange={(event) =>
                              setEditingConversationTitle(event.target.value)
                            }
                            onKeyDown={(event) =>
                              handleRenameKeyDown(event, conversation.id)
                            }
                            onBlur={() => saveRenameConversation(conversation.id)}
                            onClick={(event) => event.stopPropagation()}
                          />
                        ) : (
                          <>
                            <button
                              type="button"
                              className="aura-history-item-trigger"
                              onClick={() => {
                                setConfirmandoExclusaoId(null);
                                openConversation(conversation.id);
                              }}
                            >
                              <span className="aura-history-item-title">
                                {conversation.title}
                              </span>
                            </button>

                            <div className="aura-history-item-actions">
                              {confirmandoExclusaoId === conversation.id ? (
                                <>
                                  <button
                                    type="button"
                                    className="aura-history-action aura-history-confirm"
                                    aria-label={`Confirmar exclusão de ${conversation.title}`}
                                    onClick={(event) =>
                                      confirmarExcluirConversa(event, conversation.id)
                                    }
                                  >
                                    <Check size={14} aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    className="aura-history-action"
                                    aria-label="Cancelar exclusão"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      setConfirmandoExclusaoId(null);
                                    }}
                                  >
                                    <X size={14} aria-hidden="true" />
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    className="aura-history-action"
                                    aria-label="Renomear conversa"
                                    onClick={(event) =>
                                      startRenameConversation(event, conversation)
                                    }
                                  >
                                    <Pencil size={14} aria-hidden="true" />
                                  </button>

                                  <button
                                    type="button"
                                    className="aura-history-action"
                                    aria-label="Excluir conversa"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      setConfirmandoExclusaoId(conversation.id);
                                    }}
                                  >
                                    <Trash2 size={14} aria-hidden="true" />
                                  </button>
                                </>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="aura-sidebar-bottom">
            <Link
              to={usuarioPapel ? rotaDoPapel(usuarioPapel) : "/login"}
              className="aura-sidebar-user aura-sidebar-user-link"
            >
              <div className="aura-sidebar-user-avatar">
                <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
              </div>

              <div className="aura-sidebar-user-info">
                <div className="aura-sidebar-user-name">Voltar ao painel</div>

                <div className="aura-sidebar-user-status">
                  {usuarioPapel === "professor"
                    ? "Docente · EducaCube"
                    : usuarioPapel === "aluno"
                      ? "Discente · EducaCube"
                      : "EducaCube AURA"}
                </div>
              </div>
            </Link>

            <div className="aura-sidebar-user">
              <div className="aura-sidebar-user-avatar">
                <User size={14} strokeWidth={2} aria-hidden="true" />
              </div>

              <div className="aura-sidebar-user-info">
                <div className="aura-sidebar-user-name">
                  {usuarioNome || "Modo visualização"}
                </div>

                <div className="aura-sidebar-user-status">
                  {usuarioEmail || "Acesso temporário · EducaCube"}
                </div>
              </div>
            </div>
          </div>
        </aside>

        <main className="aura-main">
          <header className="aura-topbar">
            <div className="aura-topbar-left">
              <button
                type="button"
                className="aura-topbar-icon-btn"
                onClick={() => setSidebarOpen((open) => !open)}
                aria-label="Abrir histórico e menu"
                aria-expanded={sidebarOpen}
                aria-controls="aura-sidebar"
                title="Histórico e menu"
              >
                <PanelLeft size={17} strokeWidth={1.75} aria-hidden="true" />
              </button>

              <Link
                to={usuarioPapel ? rotaDoPapel(usuarioPapel) : "/"}
                className="aura-topbar-brand"
                title="Voltar ao EducaCube"
              >
                <img
                  src="/logo-cubeteca.webp"
                  alt=""
                  width={22}
                  height={23}
                  className="aura-topbar-logo"
                  decoding="async"
                />
                <span className="aura-topbar-wordmark">
                  Educa<em>Cube</em>
                </span>
              </Link>
            </div>

            <nav className="aura-topbar-nav" aria-label="Áreas da AURA">
              {NAV_ITEMS.filter((item) => item.id !== "config").map((item) => {
                const active = activeNav === item.id;
                const shortLabel =
                  item.id === "chat"
                    ? "Chat"
                    : item.id === "estudos"
                      ? "Estudos"
                      : item.id === "biblioteca"
                        ? "Acervo"
                        : item.id === "provas"
                          ? "Provas"
                          : item.id === "materiais"
                            ? "Materiais"
                            : item.label;

                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`aura-topbar-tab ${active ? "is-active" : ""}`}
                    aria-current={active ? "page" : undefined}
                    onClick={() => handleNavigation(item.id)}
                  >
                    {active && (
                      <motion.span
                        layoutId="aura-topbar-pill"
                        className="aura-topbar-tab-pill"
                        transition={{
                          type: "spring",
                          stiffness: 420,
                          damping: 34,
                        }}
                      />
                    )}
                    <span className="aura-topbar-tab-label">{shortLabel}</span>
                  </button>
                );
              })}
            </nav>

            <div className="aura-topbar-right">
              {auraState !== "idle" && (
                <div className="aura-live-pill" role="status">
                  <span
                    className="aura-header-status-dot"
                    data-state={auraState}
                    aria-hidden="true"
                  />
                  <span>{AURA_STATE_LABELS[auraState]}</span>
                </div>
              )}

              <button
                type="button"
                className={`aura-topbar-icon-btn ${activeNav === "config" ? "is-active" : ""}`}
                onClick={() => handleNavigation("config")}
                aria-label="Configurações da AURA"
                aria-current={activeNav === "config" ? "page" : undefined}
                title="Configurações"
              >
                <Settings size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="aura-topbar-new"
                onClick={startNewConversation}
                aria-label="Nova conversa"
              >
                <Plus size={15} strokeWidth={2} aria-hidden="true" />
                <span>Nova</span>
              </button>
            </div>
          </header>

          {          }

          {activeNav === "estudos" && (
            <PainelItensAura
              tipo="estudo"
              titulo="Meus Estudos"
              descricao="Planos de aula e respostas que você salvou da AURA."
              vazio="Nada salvo ainda. No chat, toque em Salvar numa resposta da AURA, ou crie um estudo aqui."
            />
          )}

          {activeNav === "materiais" && (
            <PainelItensAura
              tipo="material"
              titulo="Materiais"
              descricao="Resumos, textos e materiais de apoio."
              vazio="Nenhum material ainda. Salve respostas do chat ou crie um material aqui."
            />
          )}

          {activeNav === "provas" && (
            <PainelItensAura
              tipo="prova"
              titulo="Provas e Exercícios"
              descricao="Gere provas com gabarito e guarde as suas."
              vazio="Nenhuma prova salva. Use o gerador acima para criar a primeira."
              comGerador
            />
          )}

          {activeNav === "biblioteca" && (
            <PainelItensAura
              tipo="todos"
              titulo="Biblioteca"
              descricao="Tudo o que você salvou: estudos, provas e materiais."
              vazio="Sua biblioteca está vazia. Salve respostas do chat para vê-las aqui."
            />
          )}

          {activeNav === "config" && (
            <PainelConfigAura
              onExecutarComando={(comando) => {
                setActiveNav("chat");
                void sendMessage(comando);
              }}
            />
          )}

          <section
            className="aura-chat-section"
            style={
              activeNav === "chat"
                ? undefined
                : { display: "none" }
            }
          >
            {!hasConversation ? (
              <div className="aura-chat-scroll aura-chat-scroll--welcome">
                <div className="aura-welcome-stage">
                  <div className="aura-welcome">
                    <span className="aura-welcome-kicker">
                      <span>AURA</span>
                      <span className="aura-welcome-kicker-cube">EducaCube</span>
                    </span>

                    <h1
                      className="aura-welcome-title"
                      aria-label={headlineFull}
                    >
                      <span className="aura-type-ghost" aria-hidden="true">
                        {headlineFull}
                      </span>
                      <span className="aura-type-live" aria-hidden="true">
                        {(() => {
                          const [accStart, accEnd] = headlineAccentRange;
                          const shown = headlineFull.slice(0, typedLength);
                          const before = shown.slice(0, Math.min(shown.length, accStart));
                          const accent =
                            shown.length > accStart
                              ? shown.slice(accStart, Math.min(shown.length, accEnd))
                              : "";
                          const after =
                            shown.length > accEnd ? shown.slice(accEnd) : "";

                          return (
                            <>
                              {before}
                              {accent && (
                                <span className="aura-welcome-accent">{accent}</span>
                              )}
                              {after}
                            </>
                          );
                        })()}
                        <span
                          className={`aura-type-caret ${typingDone ? "is-done" : ""}`}
                        />
                      </span>
                    </h1>

                    <p className="aura-welcome-subtitle">
                      {usuarioPapel === "professor"
                        ? "Planos alinhados à BNCC, avaliações com gabarito e leitura de materiais em segundos."
                        : "Transforme livros, PDFs e anotações em roteiros, resumos e questões comentadas."}
                    </p>
                  </div>

                  <div className="aura-welcome-composer">
                    <PromptInput
                      defaultExpanded
                      fullWidth
                      value={input}
                      onChange={setInput}
                      externalAttachments={attachments}
                      onFilesSelected={(files) => {
                        if (files instanceof FileList) {
                          addFiles(files);
                        } else {
                          const dt = new DataTransfer();
                          files.forEach((f) => dt.items.add(f));
                          addFiles(dt.files);
                        }
                      }}
                      onRemoveExternalAttachment={removeAttachment}
                      isBusy={isBusy}
                      onStopGenerating={handleStopGenerating}
                      disabled={!isOnline}
                      isTouch={isTouch}
                      placeholder={
                        isOnline
                          ? "Escreva sua pergunta, cole um texto ou arraste um PDF..."
                          : "Sem conexão no momento..."
                      }
                      notice={anexoAviso || avisoVoz}
                      onDismissNotice={() => {
                        setAnexoAviso("");
                        setAvisoVoz("");
                      }}
                      onVoiceStateChange={(recording, level) => {
                        setMicActive(recording);
                        setAudioLevel(level);
                        setAuraState(
                          recording
                            ? "listening"
                            : isOnlineRef.current
                              ? "idle"
                              : "offline"
                        );
                      }}
                      onVoiceError={(msg) => setAvisoVoz(msg)}
                      onSubmit={(text, meta) => {
                        const trimmed = text.trim();
                        if (!trimmed && !attachments.some((a) => a.status === "pronto")) {
                          return;
                        }
                        let finalPrompt = trimmed;
                        if (trimmed && !trimmed.startsWith("/")) {
                          const tags: string[] = [];
                          if (meta.model && meta.model !== "AURA Pedagógica") {
                            tags.push(`Modo: ${meta.model}`);
                          }
                          if (meta.effort === "Rápido") {
                            tags.push("Resposta objetiva e direta");
                          } else if (meta.effort === "Aprofundado") {
                            tags.push("Resposta detalhada e aprofundada");
                          }
                          if (tags.length > 0) {
                            finalPrompt = `[${tags.join(" · ")}]\n${trimmed}`;
                          }
                        }
                        void sendMessage(finalPrompt);
                      }}
                    />

                    <div
                      className="aura-quick-actions"
                      aria-label="Atalhos pedagógicos"
                    >
                      {[
                        {
                          id: "plano",
                          label: "Plano BNCC",
                          prompt:
                            "Crie um plano de aula estruturado e alinhado à BNCC sobre o tema que vou informar.",
                        },
                        {
                          id: "prova",
                          label: "Criar prova",
                          prompt:
                            "Monte uma avaliação pedagógica com questões variadas e gabarito comentado separado.",
                        },
                        {
                          id: "resumo",
                          label: "Resumir conteúdo",
                          prompt:
                            "Explique de forma clara e estruturada os principais conceitos do tema ou PDF que vou enviar.",
                        },
                      ].map((action) => (
                        <button
                          key={action.id}
                          type="button"
                          className="aura-quick-pill"
                          onClick={() => sendMessage(action.prompt)}
                        >
                          <span>{action.label}</span>
                        </button>
                      ))}
                    </div>

                    <p className="aura-disclaimer">
                      A AURA pode cometer erros. Revise informações importantes.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div
                className="aura-chat-scroll"
                ref={scrollRef}
                onScroll={handleMessagesScroll}
              >
                <div className="aura-chat-content">
                  <div className="aura-messages">
                    {messages.map((message) => {
                      if (message.role === "user") {
                        return (
                          <div key={message.id} className="aura-message user">
                            <div className="aura-user-message">
                              {message.content}
                            </div>
                          </div>
                        );
                      }

                      if (message.status === "error") {
                        return (
                          <div
                            key={message.id}
                            className="aura-error"
                            role="alert"
                          >
                            <AlertTriangle size={16} aria-hidden="true" />

                            <span>Não consegui concluir essa resposta.</span>

                            <button
                              type="button"
                              className="aura-retry-btn"
                              onClick={retryLastMessage}
                            >
                              Tentar novamente
                            </button>
                          </div>
                        );
                      }

                      const isSpeaking = speakingMessageId === message.id;

                      const {
                        texto: textoVisivel,
                        perguntas: perguntasAura,
                      } = extrairPerguntas(message.content);

                      const ehUltima =
                        messages[messages.length - 1]?.id === message.id;

                      return (
                        <div
                          key={message.id}
                          className="aura-message assistant"
                        >
                          <div className="aura-assistant-message">
                            <div className="aura-assistant-avatar" aria-hidden="true">
                              <img
                                src="/logo-cubeteca.webp"
                                alt=""
                                width={20}
                                height={21}
                                className="aura-assistant-logo"
                                decoding="async"
                              />
                            </div>

                            <div className="aura-assistant-content">
                              <div className="aura-assistant-name">AURA</div>

                              <div className="aura-markdown">
                                {renderAuraMarkdown(textoVisivel)}
                              </div>

                              {(() => {
                                const documento =
                                  respostaVeioDePedidoDeDocumento(
                                    messages,
                                    messages.findIndex(
                                      (m) => m.id === message.id
                                    )
                                  )
                                    ? detectarDocumento(textoVisivel)
                                    : null;

                                return documento ? (
                                  <CartaoDocumentoAura
                                    documento={documento}
                                    ativo={documentoAberto === message.id}
                                    onAbrir={() => setDocumentoAberto(message.id)}
                                  />
                                ) : null;
                              })()}

                              {perguntasAura.length > 0 &&
                                ehUltima &&
                                !isBusy &&
                                !assistente && (
                                  <button
                                    type="button"
                                    className="aura-answer-questions"
                                    onClick={() =>
                                      abrirPerguntasDoModelo(perguntasAura)
                                    }
                                  >
                                    Responder às perguntas da AURA
                                  </button>
                                )}

                              <div className="aura-message-actions">
                                {textoVisivel && (
                                  <div className="aura-tooltip-trigger">
                                    <MenuBaixarAura
                                      titulo={tituloDaMensagem(message)}
                                      conteudo={textoVisivel}
                                    />

                                    <span className="aura-tooltip">Baixar</span>
                                  </div>
                                )}

                                <div className="aura-tooltip-trigger">
                                  <button
                                    type="button"
                                    className="aura-message-action"
                                    onClick={() => abrirSalvar(message)}
                                    aria-label="Salvar na biblioteca"
                                  >
                                    <Bookmark size={15} aria-hidden="true" />
                                  </button>

                                  <span className="aura-tooltip">Salvar</span>
                                </div>

                                <div className="aura-tooltip-trigger">
                                  <button
                                    type="button"
                                    className="aura-message-action"
                                    onClick={() => copyMessage(message)}
                                    aria-label="Copiar resposta"
                                  >
                                    {copiedMessageId === message.id ? (
                                      <Check size={15} aria-hidden="true" />
                                    ) : (
                                      <Copy size={15} aria-hidden="true" />
                                    )}
                                  </button>

                                  <span className="aura-tooltip">
                                    {copiedMessageId === message.id
                                      ? "Copiado"
                                      : "Copiar"}
                                  </span>
                                </div>

                                <div className="aura-tooltip-trigger">
                                  <button
                                    type="button"
                                    className="aura-message-action"
                                    onClick={() => regenerate(message.id)}
                                    aria-label="Regenerar resposta"
                                  >
                                    <RotateCcw size={15} aria-hidden="true" />
                                  </button>

                                  <span className="aura-tooltip">Regenerar</span>
                                </div>

                                <div className="aura-tooltip-trigger">
                                  <button
                                    type="button"
                                    className="aura-message-action"
                                    onClick={() => toggleSpeak(message)}
                                    aria-label={
                                      isSpeaking
                                        ? "Parar áudio"
                                        : "Ouvir resposta"
                                    }
                                  >
                                    {isSpeaking ? (
                                      <VolumeX size={15} aria-hidden="true" />
                                    ) : (
                                      <Volume2 size={15} aria-hidden="true" />
                                    )}
                                  </button>

                                  <span className="aura-tooltip">
                                    {isSpeaking ? "Parar" : "Ouvir"}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    <AnimatePresence>
                      {isBusy && (
                        <motion.div
                          className="aura-thinking"
                          initial={
                            reducedMotion ? false : { opacity: 0, y: 8 }
                          }
                          animate={{ opacity: 1, y: 0 }}
                          exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
                          transition={{ duration: 0.22, ease: easePremium }}
                        >
                          <MorphingSquare size={15} />

                          <span>
                            {auraState === "generating"
                              ? "AURA está respondendo"
                              : "AURA está pensando"}
                          </span>

                          <span className="aura-thinking-dots" aria-hidden="true">
                            <span className="aura-thinking-dot" />
                            <span className="aura-thinking-dot" />
                            <span className="aura-thinking-dot" />
                          </span>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                <AnimatePresence>
                  {showScrollToLatest && (
                    <motion.button
                      type="button"
                      className="aura-scroll-latest"
                      onClick={scrollToLatest}
                      initial={
                        reducedMotion
                          ? false
                          : { opacity: 0, y: 8, scale: 0.96 }
                      }
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={
                        reducedMotion
                          ? undefined
                          : { opacity: 0, y: 8, scale: 0.96 }
                      }
                      transition={{ duration: 0.2, ease: easePremium }}
                    >
                      <ChevronDown size={16} aria-hidden="true" />
                      <span>Nova resposta</span>
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            )}

            {hasConversation && (
            <div className="aura-composer-area">
              <div className="aura-composer">
                <PromptInput
                  fullWidth
                  value={input}
                  onChange={setInput}
                  externalAttachments={attachments}
                  onFilesSelected={(files) => {
                    if (files instanceof FileList) {
                      addFiles(files);
                    } else {
                      const dt = new DataTransfer();
                      files.forEach((f) => dt.items.add(f));
                      addFiles(dt.files);
                    }
                  }}
                  onRemoveExternalAttachment={removeAttachment}
                  isBusy={isBusy}
                  onStopGenerating={handleStopGenerating}
                  disabled={!isOnline}
                  isTouch={isTouch}
                  placeholder={
                    isOnline
                      ? "Pergunte à AURA, peça um plano de aula ou anexe um PDF..."
                      : "Sem conexão no momento..."
                  }
                  notice={anexoAviso || avisoVoz}
                  onDismissNotice={() => {
                    setAnexoAviso("");
                    setAvisoVoz("");
                  }}
                  onVoiceStateChange={(recording, level) => {
                    setMicActive(recording);
                    setAudioLevel(level);
                    setAuraState(
                      recording
                        ? "listening"
                        : isOnlineRef.current
                          ? "idle"
                          : "offline"
                    );
                  }}
                  onVoiceError={(msg) => setAvisoVoz(msg)}
                  onSubmit={(text, meta) => {
                    const trimmed = text.trim();
                    if (!trimmed && !attachments.some((a) => a.status === "pronto")) {
                      return;
                    }
                    let finalPrompt = trimmed;
                    if (trimmed && !trimmed.startsWith("/")) {
                      const tags: string[] = [];
                      if (meta.model && meta.model !== "AURA Pedagógica") {
                        tags.push(`Modo: ${meta.model}`);
                      }
                      if (meta.effort === "Rápido") {
                        tags.push("Resposta objetiva e direta");
                      } else if (meta.effort === "Aprofundado") {
                        tags.push("Resposta detalhada e aprofundada");
                      }
                      if (tags.length > 0) {
                        finalPrompt = `[${tags.join(" · ")}]\n${trimmed}`;
                      }
                    }
                    void sendMessage(finalPrompt);
                  }}
                />

                <div className="aura-composer-meta">
                  {isOnline ? (
                    <p className="aura-disclaimer aura-disclaimer--chat">
                      A AURA pode cometer erros. Revise informações importantes.
                    </p>
                  ) : (
                    <span className="aura-composer-hint">
                      <WifiOff
                        size={12}
                        style={{ display: "inline", marginRight: 5 }}
                        aria-hidden="true"
                      />
                      Sem conexão
                    </span>
                  )}
                </div>
              </div>
            </div>
            )}
          </section>

          <AnimatePresence>
            {assistente && (
              <AssistenteCriacaoAura
                key="assistente-criacao"
                titulo={assistente.titulo}
                subtitulo={
                  assistente.subtitulo
                }
                passos={assistente.passos}
                previas={assistente.previas}
                rotuloFinal={
                  assistente.rotuloFinal
                }
                onConcluir={
                  assistente.aoConcluir
                }
                onFechar={() =>
                  setAssistente(null)
                }
              />
            )}
          </AnimatePresence>

          {salvarMensagem && (
            <ModalSalvarAura
              tituloSugerido={
                salvarMensagem.titulo
              }
              conteudo={
                salvarMensagem.conteudo
              }
              onFechar={() =>
                setSalvarMensagem(null)
              }
            />
          )}
        </main>

        {documentoPainel && (
          <PainelDocumentoAura
            key={documentoPainel.id}
            titulo={documentoPainel.titulo}
            conteudo={documentoPainel.conteudo}
            editado={
              docsEditados[documentoPainel.id] !==
              undefined
            }
            onEditar={(novo) =>
              setDocsEditados((atual) => ({
                ...atual,
                [documentoPainel.id]: novo,
              }))
            }
            onRestaurar={() =>
              setDocsEditados((atual) => {
                const copia = { ...atual };
                delete copia[documentoPainel.id];
                return copia;
              })
            }
            onPedirAjuste={(pedido) => {
              const editado =
                docsEditados[documentoPainel.id];

              setDocumentoAberto(null);

              sendMessage(
                editado !== undefined
                  ? `Ajuste o documento "${documentoPainel.titulo}": ${pedido}\n\nUse esta versão atual (eu editei o texto):\n\n${editado}`
                  : `Ajuste o documento "${documentoPainel.titulo}": ${pedido}`
              );
            }}
            onSalvar={() =>
              setSalvarMensagem({
                titulo: documentoPainel.titulo,
                conteudo: documentoPainel.conteudo,
              })
            }
            onFechar={() =>
              setDocumentoAberto(null)
            }
          />
        )}
      </div>
    </div>
  );
}
