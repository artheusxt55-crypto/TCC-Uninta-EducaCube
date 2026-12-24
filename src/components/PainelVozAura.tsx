import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Mic, MicOff, PhoneOff } from "lucide-react";
import {
  AuraVozClient,
  type EstadoVozAura,
  type PerfilVozAura,
  type TimerVozAura,
  type VozAuraNome,
} from "../lib/aura-voz-client";
import "../styles/aura-voz.css";

interface TranscricaoItem {
  id: string;
  role: "user" | "aura";
  texto: string;
}

interface PainelVozAuraProps {
  onEnviarParaChat: (prompt: string) => void;
}

const MODOS_VOZ: Array<{
  id: PerfilVozAura;
  titulo: string;
  descricao: string;
}> = [
  {
    id: "tutoria",
    titulo: "Explicação guiada",
    descricao: "Destrave um conceito difícil em conversa direta, sem jargões.",
  },
  {
    id: "prova-oral",
    titulo: "Simular prova oral",
    descricao: "Responda uma pergunta por vez e receba correção imediata.",
  },
  {
    id: "plano-aula",
    titulo: "Roteiro de aula",
    descricao: "Estruture objetivos, dinâmica e avaliação falando em voz alta.",
  },
  {
    id: "debate",
    titulo: "Defesa de seminário",
    descricao: "Treine argumentos e contra-perguntas antes de apresentar.",
  },
];

const BAR_WEIGHTS = [
  0.22, 0.34, 0.48, 0.38, 0.62, 0.78, 0.56, 0.85, 0.94, 0.72, 0.98, 0.88, 1.0,
  0.92, 0.96, 0.84, 0.9, 0.74, 0.82, 0.66, 0.76, 0.58, 0.68, 0.46, 0.52, 0.36,
  0.28, 0.2,
];

function formatarMinSeg(segundos: number): string {
  const m = Math.floor(segundos / 60);
  const s = String(segundos % 60).padStart(2, "0");
  return `${String(m).padStart(2, "0")}:${s}`;
}

export function PainelVozAura({ onEnviarParaChat }: PainelVozAuraProps) {
  const clientRef = useRef<AuraVozClient | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  const [perfilVoz, setPerfilVoz] = useState<PerfilVozAura>("tutoria");
  const [voz, setVoz] = useState<VozAuraNome>("Aoede");
  const [estado, setEstado] = useState<EstadoVozAura>("idle");
  const [statusLabel, setStatusLabel] = useState("Pronta para conversar por voz");
  const [erro, setErro] = useState<string | null>(null);
  const [mutado, setMutado] = useState(false);
  const [nivel, setNivel] = useState<{ source: "input" | "output" | "idle"; value: number }>({
    source: "idle",
    value: 0,
  });
  const [timer, setTimer] = useState<TimerVozAura | null>(null);
  const [transcricao, setTranscricao] = useState<TranscricaoItem[]>([]);

  useEffect(() => {
    const client = new AuraVozClient({
      onStatus: (state, label) => {
        setEstado(state);
        setStatusLabel(label);
        if (state === "idle") {
          setMutado(false);
          setTimer(null);
          setNivel({ source: "idle", value: 0 });
        }
      },
      onLevel: (source, value) => {
        setNivel({ source, value });
      },
      onTimer: (t) => setTimer(t),
      onError: (msg) => setErro(msg),
      onTranscript: (role, chunk) => {
        setTranscricao((prev) => {
          const ultimo = prev[prev.length - 1];
          if (ultimo && ultimo.role === role) {
            return [
              ...prev.slice(0, -1),
              { ...ultimo, texto: ultimo.texto + chunk },
            ];
          }
          return [
            ...prev,
            { id: `${Date.now()}-${Math.random()}`, role, texto: chunk },
          ];
        });
      },
    });

    clientRef.current = client;
    return () => {
      client.disconnect();
      clientRef.current = null;
    };
  }, []);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [transcricao]);

  const ativa = estado === "listening" || estado === "speaking";
  const conectando = estado === "connecting";

  const alturas = useMemo(() => {
    return BAR_WEIGHTS.map((peso, i) => {
      if (!ativa || nivel.value <= 0.01) return 6;
      const variacao = 0.8 + ((i * 7) % 5) * 0.08;
      return Math.max(6, Math.min(76, Math.round(8 + nivel.value * 70 * peso * variacao)));
    });
  }, [ativa, nivel.value]);

  async function alternarSessao() {
    setErro(null);
    const client = clientRef.current;
    if (!client) return;

    if (client.isConnected) {
      client.disconnect();
      return;
    }

    try {
      setTranscricao([]);
      await client.connect({ voz, perfilVoz });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível iniciar a conversa por voz.");
      client.disconnect();
    }
  }

  function alternarMudo() {
    const client = clientRef.current;
    if (!client || !ativa) return;
    const novo = !mutado;
    setMutado(novo);
    client.setMuted(novo);
  }

  function levarParaChatTexto() {
    if (transcricao.length === 0) return;
    const resumoConversa = transcricao
      .map((item) => `${item.role === "user" ? "Usuário" : "Aura"}: ${item.texto.trim()}`)
      .join("\n");
    clientRef.current?.disconnect();
    onEnviarParaChat(
      `Com base nesta conversa que tivemos por voz, organize um resumo claro e estruturado com os pontos principais e próximos passos:\n\n${resumoConversa}`
    );
  }

  return (
    <section className="aura-voz-view" aria-label="Conversa por voz com a Aura">
      <div className="aura-voz-container">
        <header className="aura-voz-head">
          <div>
            <div className="aura-voz-eyebrow">Voz em tempo real • Interrupção imediata</div>
            <h1 className="aura-voz-title">Mesa de voz da Aura</h1>
            <p className="aura-voz-sub">
              Escolha o formato da conversa e fale normalmente. Se quiser interromper enquanto a
              Aura explica, basta falar por cima.
            </p>
          </div>

          <label className="aura-voz-voice-picker">
            <span>Timbre</span>
            <select
              value={voz}
              disabled={ativa || conectando}
              onChange={(e) => setVoz(e.target.value as VozAuraNome)}
            >
              <option value="Aoede">Aoede</option>
              <option value="Kore">Kore</option>
              <option value="Puck">Puck</option>
              <option value="Charon">Charon</option>
              <option value="Fenrir">Fenrir</option>
            </select>
          </label>
        </header>

        <div className="aura-voz-modes" role="radiogroup" aria-label="Modo de conversa por voz">
          {MODOS_VOZ.map((modo) => {
            const selecionado = perfilVoz === modo.id;
            return (
              <button
                key={modo.id}
                type="button"
                role="radio"
                aria-checked={selecionado}
                disabled={ativa || conectando}
                className={`aura-voz-mode-card ${selecionado ? "is-selected" : ""}`}
                onClick={() => setPerfilVoz(modo.id)}
              >
                <span className="aura-voz-mode-title">{modo.titulo}</span>
                <span className="aura-voz-mode-desc">{modo.descricao}</span>
              </button>
            );
          })}
        </div>

        {erro && (
          <div className="aura-voz-error" role="alert">
            {erro}
          </div>
        )}

        <div className="aura-voz-console">
          <div className="aura-voz-console-top">
            <div className="aura-voz-status-pill">
              <span
                className={`aura-voz-dot ${
                  estado === "listening"
                    ? "is-listening"
                    : estado === "speaking"
                      ? "is-speaking"
                      : estado === "connecting"
                        ? "is-connecting"
                        : ""
                }`}
                aria-hidden="true"
              />
              <span>{statusLabel}</span>
            </div>

            <div className="aura-voz-telemetry">
              {timer
                ? `${formatarMinSeg(timer.remainingSec)} restantes · pausa automática em ${timer.idleRemainingSec}s`
                : "Encerramento automático em 45s de silêncio"}
            </div>
          </div>

          <div className="aura-voz-meter" aria-hidden="true">
            {alturas.map((h, idx) => (
              <span
                key={idx}
                className={`aura-voz-bar ${
                  nivel.source === "input"
                    ? "is-input"
                    : nivel.source === "output"
                      ? "is-output"
                      : ""
                }`}
                style={{ height: `${h}px` }}
              />
            ))}
          </div>

          <div className="aura-voz-controls">
            <button
              type="button"
              className={`aura-voz-btn-primary ${ativa ? "is-danger" : ""}`}
              disabled={conectando}
              onClick={alternarSessao}
            >
              {ativa ? (
                <>
                  <PhoneOff size={16} strokeWidth={2} aria-hidden="true" />
                  <span>Encerrar sessão</span>
                </>
              ) : (
                <>
                  <Mic size={16} strokeWidth={2} aria-hidden="true" />
                  <span>{conectando ? "Conectando..." : "Iniciar conversa por voz"}</span>
                </>
              )}
            </button>

            <button
              type="button"
              className="aura-voz-btn-ghost"
              disabled={!ativa}
              onClick={alternarMudo}
            >
              {mutado ? (
                <>
                  <Mic size={15} strokeWidth={2} aria-hidden="true" />
                  <span>Reativar microfone</span>
                </>
              ) : (
                <>
                  <MicOff size={15} strokeWidth={2} aria-hidden="true" />
                  <span>Silenciar microfone</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="aura-voz-log-card">
          <div className="aura-voz-log-head">
            <span className="aura-voz-log-title">Transcrição ao vivo</span>
            {transcricao.length > 0 && (
              <button
                type="button"
                className="aura-voz-btn-ghost"
                onClick={levarParaChatTexto}
              >
                <span>Organizar no Chat</span>
                <ArrowUpRight size={14} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="aura-voz-log-body">
            {transcricao.length === 0 ? (
              <p className="aura-voz-empty">
                A transcrição aparece aqui enquanto vocês conversam. Use fone de ouvido para
                interrupções mais limpas.
              </p>
            ) : (
              transcricao.map((item) => (
                <p
                  key={item.id}
                  className={`aura-voz-line ${item.role === "user" ? "is-user" : ""}`}
                >
                  <strong>{item.role === "user" ? "Você" : "Aura"}</strong>
                  {item.texto}
                </p>
              ))
            )}
            <div ref={logEndRef} />
          </div>
        </div>
      </div>
    </section>
  );
}
