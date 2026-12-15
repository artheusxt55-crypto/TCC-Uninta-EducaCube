import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Pencil,
  Send,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import {
  baixarMarkdown,
  baixarPdf,
  paginasParaPrevia,
  separarGabarito,
  type PaginaPrevia,
} from "../lib/aura-export";
import { rotuloDoTipo, type DocumentoDetectado } from "../lib/aura-documento";
import { auditarDocumentoAura } from "../lib/aura-auditoria";
import { AbstractCubeIsometricLoader } from "./ui/abstract-cube-isometric-loader";
import "../styles/aura-documento.css";

/* ---------- cartão que aparece abaixo da resposta ---------- */

export function CartaoDocumentoAura({
  documento,
  conteudo,
  ativo,
  onAbrir,
}: {
  documento: DocumentoDetectado;
  conteudo?: string;
  ativo: boolean;
  onAbrir: () => void;
}) {
  const auditoria = useMemo(
    () => (conteudo ? auditarDocumentoAura(conteudo, documento.tipo) : null),
    [conteudo, documento.tipo]
  );

  return (
    <div className={`ad-cartao${ativo ? " ativo" : ""}`}>
      <div className="ad-cartao-icone" aria-hidden="true">
        <FileText size={20} />
      </div>

      <div className="ad-cartao-info">
        <strong title={documento.titulo}>{documento.titulo}</strong>
        <span>
          {rotuloDoTipo(documento.tipo)} • PDF e Markdown
          {documento.temGabarito ? " • com gabarito" : ""}
        </span>
        {auditoria && (
          <span className={`ad-audit-pill is-${auditoria.nivel}`}>
            <ShieldCheck size={12} aria-hidden="true" />
            <span>Auditoria {auditoria.pontuacao}/100</span>
          </span>
        )}
      </div>

      <button type="button" className="ad-cartao-botao" onClick={onAbrir}>
        <span className="ad-cartao-pdf">PDF</span>
        {ativo ? "Aberto" : "Visualizar"}
      </button>
    </div>
  );
}

/* ---------- desenho das páginas (mesma diagramação do PDF) ---------- */

function PaginaCanvas({ pagina, largura }: { pagina: PaginaPrevia; largura: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const k = largura / pagina.largura;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    canvas.width = Math.round(largura * dpr);
    canvas.height = Math.round(pagina.altura * k * dpr);
    ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, pagina.largura, pagina.altura);

    for (const op of pagina.ops) {
      if (op.t === "linha") {
        ctx.strokeStyle = op.cor;
        ctx.lineWidth = op.w;
        ctx.beginPath();
        ctx.moveTo(op.x1, pagina.altura - op.y);
        ctx.lineTo(op.x2, pagina.altura - op.y);
        ctx.stroke();
        continue;
      }

      const familia =
        op.fonte === "F3" ? '"Courier New", Courier, monospace' : 'Helvetica, Arial, "Liberation Sans", sans-serif';
      ctx.font = `${op.fonte === "F2" ? "bold " : ""}${op.corpo}px ${familia}`;
      ctx.fillStyle = op.cinza ? "#737373" : "#111111";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(op.s, op.x, pagina.altura - op.y);
    }
  }, [pagina, largura]);

  return <canvas ref={ref} className="ad-pagina" style={{ width: largura, height: pagina.altura * (largura / pagina.largura) }} />;
}

type Parte = "tudo" | "questoes" | "gabarito";

export interface VersaoDocumento {
  id: string;
  versao: number;
  titulo: string;
}

/* ---------- painel lateral estilo Claude Artifacts ---------- */

export function PainelDocumentoAura({
  titulo,
  conteudo,
  editado,
  criando = false,
  statusCriacao = null,
  versoes = [],
  versaoAtualId,
  onSelecionarVersao,
  onEditar,
  onRestaurar,
  onPedirAjuste,
  onSalvar,
  onFechar,
}: {
  titulo: string;
  conteudo: string;
  editado: boolean;
  criando?: boolean;
  statusCriacao?: { titulo: string; detalhe: string } | null;
  versoes?: VersaoDocumento[];
  versaoAtualId?: string;
  onSelecionarVersao?: (id: string) => void;
  onEditar: (novo: string) => void;
  onRestaurar: () => void;
  onPedirAjuste: (pedido: string) => void;
  onSalvar: () => void;
  onFechar: () => void;
}) {
  const [aba, setAba] = useState<"pdf" | "markdown" | "auditoria">("pdf");
  const [parte, setParte] = useState<Parte>("tudo");
  const [editando, setEditando] = useState(false);
  const [rascunho, setRascunho] = useState(conteudo);
  const [ajuste, setAjuste] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [largura, setLargura] = useState(520);
  const areaRef = useRef<HTMLDivElement | null>(null);

  const auditoria = useMemo(
    () => (criando ? null : auditarDocumentoAura(conteudo)),
    [conteudo, criando]
  );

  const { questoes, gabarito } = useMemo(() => separarGabarito(conteudo), [conteudo]);
  const temPartes = gabarito !== null;

  // Se o gabarito sumiu (edição), volta para o documento todo.
  useEffect(() => {
    if (!temPartes && parte !== "tudo") setParte("tudo");
  }, [temPartes, parte]);

  useEffect(() => {
    if (!editando) setRascunho(conteudo);
  }, [conteudo, editando]);

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") onFechar();
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [onFechar]);

  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;

    const medir = () => setLargura(Math.max(240, Math.min(820, el.clientWidth - 32)));
    medir();

    if (typeof ResizeObserver === "undefined") return;
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, [aba]);

  const textoDaParte = parte === "questoes" ? questoes : parte === "gabarito" ? gabarito || "" : conteudo;
  const tituloDaParte =
    parte === "questoes" ? `${titulo} (questões)` : parte === "gabarito" ? `${titulo} (gabarito)` : titulo;

  const paginas = useMemo(
    () => (aba === "pdf" ? paginasParaPrevia(tituloDaParte, textoDaParte) : []),
    [aba, tituloDaParte, textoDaParte]
  );

  function baixar() {
    if (criando) return;
    baixarPdf(titulo, textoDaParte, parte === "questoes" ? " questoes" : parte === "gabarito" ? " gabarito" : "");
  }

  function copiarTexto() {
    if (criando || !conteudo) return;
    navigator.clipboard?.writeText(conteudo).then(() => {
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 1800);
    }).catch(() => undefined);
  }

  function enviarAjuste(evento: FormEvent) {
    evento.preventDefault();
    const pedido = ajuste.trim();
    if (!pedido || criando) return;
    onPedirAjuste(pedido);
    setAjuste("");
  }

  function aplicarEdicao() {
    onEditar(rascunho);
    setEditando(false);
  }

  return (
    <aside className="ad-painel" aria-label={`Visualizador: ${titulo}`}>
      <header className="ad-topo">
        <div className="ad-topo-titulo">
          <FileText size={16} aria-hidden="true" />
          <strong title={titulo}>{criando ? "Criando documento..." : titulo}</strong>
          {editado && !criando && <em className="ad-editado">editado</em>}
        </div>

        <div className="ad-topo-acoes">
          {!criando && (
            <>
              <button
                type="button"
                className="ad-topo-btn"
                onClick={copiarTexto}
                title="Copiar conteúdo"
              >
                {copiado ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                <span>{copiado ? "Copiado" : "Copiar"}</span>
              </button>

              <button
                type="button"
                className="ad-topo-btn primario"
                onClick={baixar}
                title="Baixar arquivo PDF"
              >
                <Download size={14} aria-hidden="true" />
                <span>Baixar PDF</span>
              </button>
            </>
          )}

          <button type="button" className="ad-icone" onClick={onFechar} aria-label="Fechar visualizador">
            <X size={18} />
          </button>
        </div>
      </header>

      {!criando && (
        <div className="ad-barra">
          <div className="ad-abas" role="tablist">
            <button type="button" role="tab" aria-selected={aba === "pdf"} className={aba === "pdf" ? "on" : ""} onClick={() => setAba("pdf")}>
              Prévia PDF
            </button>
            <button type="button" role="tab" aria-selected={aba === "markdown"} className={aba === "markdown" ? "on" : ""} onClick={() => setAba("markdown")}>
              Markdown
            </button>
            {auditoria && (
              <button type="button" role="tab" aria-selected={aba === "auditoria"} className={aba === "auditoria" ? "on" : ""} onClick={() => setAba("auditoria")}>
                Auditoria · {auditoria.pontuacao}
              </button>
            )}
          </div>

          <div className="ad-barra-direita">
            {versoes.length > 1 && onSelecionarVersao && (
              <div className="ad-versoes" role="group" aria-label="Versões do documento">
                {versoes.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    className={v.id === versaoAtualId ? "on" : ""}
                    onClick={() => onSelecionarVersao(v.id)}
                    title={v.titulo}
                  >
                    v{v.versao}
                  </button>
                ))}
              </div>
            )}

            {aba === "pdf" && temPartes && (
              <div className="ad-partes" role="group" aria-label="Parte do documento">
                {([
                  ["tudo", "Completo"],
                  ["questoes", "Só questões"],
                  ["gabarito", "Só gabarito"],
                ] as [Parte, string][]).map(([id, rotulo]) => (
                  <button key={id} type="button" className={parte === id ? "on" : ""} onClick={() => setParte(id)}>
                    {rotulo}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="ad-area" ref={areaRef}>
        {criando ? (
          <div className="ad-criando-stage">
            <div className="ad-criando-header">
              <AbstractCubeIsometricLoader
                dotSize={5}
                gap={3}
                speed={1.15}
                gradient={{
                  from: "#E4DAFC",
                  via: "#A78BFA",
                  to: "#6D4AFF",
                  direction: "diagonal",
                }}
                bloom
              />
              <div className="ad-criando-copy">
                <strong>{statusCriacao?.titulo || "AURA está criando seu documento"}</strong>
                <span>
                  {statusCriacao?.detalhe ||
                    "Estruturando conteúdo, revisando critérios e preparando a prévia em PDF..."}
                </span>
              </div>
            </div>

            <div className="ad-criando-folha" aria-hidden="true">
              <div className="ad-skel ad-skel-title" />
              <div className="ad-skel ad-skel-sub" />
              <div className="ad-skel-divider" />
              <div className="ad-skel ad-skel-line" />
              <div className="ad-skel ad-skel-line short" />
              <div className="ad-skel ad-skel-line" />
              <div className="ad-skel ad-skel-line med" />
              <div className="ad-skel ad-skel-line" />
              <div className="ad-skel ad-skel-line short" />
            </div>
          </div>
        ) : aba === "pdf" ? (
          <div className="ad-paginas">
            {paginas.map((p, i) => (
              <div key={i} className="ad-pagina-wrap">
                <PaginaCanvas pagina={p} largura={largura} />
                <span className="ad-pagina-num">
                  Página {i + 1} de {paginas.length}
                </span>
              </div>
            ))}
          </div>
        ) : aba === "auditoria" && auditoria ? (
          <div className="ad-auditoria">
            <div className={`ad-audit-header is-${auditoria.nivel}`}>
              <div className="ad-audit-score-group">
                <span className="ad-audit-score">{auditoria.pontuacao}</span>
                <div>
                  <strong>Auditoria Pedagógica</strong>
                  <p>{auditoria.resumo}</p>
                </div>
              </div>

              <div className="ad-audit-metrics">
                {auditoria.metricas.questoes > 0 && (
                  <span>{auditoria.metricas.questoes} questões</span>
                )}
                {auditoria.metricas.respostasGabarito > 0 && (
                  <span>{auditoria.metricas.respostasGabarito} no gabarito</span>
                )}
                <span>{auditoria.metricas.palavras} palavras</span>
                <span>{auditoria.metricas.temBncc ? "BNCC ✓" : "Sem BNCC"}</span>
              </div>
            </div>

            <ul className="ad-audit-list">
              {auditoria.itens.map((item) => (
                <li key={item.id} className={`ad-audit-item is-${item.status}`}>
                  <span className="ad-audit-icon" aria-hidden="true">
                    {item.status === "ok" ? (
                      <CheckCircle2 size={16} />
                    ) : item.status === "aviso" ? (
                      <AlertTriangle size={16} />
                    ) : (
                      <XCircle size={16} />
                    )}
                  </span>
                  <div className="ad-audit-body">
                    <strong>{item.titulo}</strong>
                    <p>{item.detalhe}</p>
                  </div>
                </li>
              ))}
            </ul>

            {auditoria.promptCorrecao ? (
              <button
                type="button"
                className="ad-btn primario ad-audit-fix"
                onClick={() => onPedirAjuste(auditoria.promptCorrecao!)}
              >
                <ShieldCheck size={15} aria-hidden="true" />
                Corrigir pontos automaticamente com a Aura
              </button>
            ) : (
              <button
                type="button"
                className="ad-btn ad-audit-fix"
                onClick={() =>
                  onPedirAjuste(
                    "Faça uma revisão aprofundada de rigor pedagógico, clareza dos enunciados e habilidades BNCC mantendo a estrutura pronta para PDF."
                  )
                }
              >
                <ShieldCheck size={15} aria-hidden="true" />
                Solicitar revisão pedagógica aprofundada
              </button>
            )}
          </div>
        ) : editando ? (
          <textarea
            className="ad-editor"
            value={rascunho}
            onChange={(e) => setRascunho(e.target.value)}
            spellCheck
            aria-label="Editar texto do documento"
          />
        ) : (
          <pre className="ad-md">{conteudo}</pre>
        )}
      </div>

      <footer className="ad-rodape">
        {aba === "markdown" && (
          <div className="ad-linha">
            {editando ? (
              <>
                <button type="button" className="ad-btn primario" onClick={aplicarEdicao}>
                  Aplicar edição
                </button>
                <button type="button" className="ad-btn" onClick={() => { setRascunho(conteudo); setEditando(false); }}>
                  Cancelar
                </button>
              </>
            ) : (
              <>
                <button type="button" className="ad-btn" onClick={() => setEditando(true)}>
                  <Pencil size={14} /> Editar o texto
                </button>
                {editado && (
                  <button type="button" className="ad-btn" onClick={onRestaurar}>
                    Voltar ao original
                  </button>
                )}
              </>
            )}
          </div>
        )}

        <form className="ad-ajuste" onSubmit={enviarAjuste}>
          <input
            value={ajuste}
            onChange={(e) => setAjuste(e.target.value)}
            placeholder="Pedir ajuste à AURA (ex.: deixe mais difícil)"
            maxLength={500}
            aria-label="Pedir ajuste à AURA"
          />
          <button type="submit" className="ad-icone" disabled={!ajuste.trim()} aria-label="Enviar pedido de ajuste">
            <Send size={16} />
          </button>
        </form>

        <div className="ad-linha">
          <button type="button" className="ad-btn primario" onClick={baixar}>
            <Download size={14} className="ad-seta" /> Baixar PDF
          </button>
          <button type="button" className="ad-btn" onClick={() => baixarMarkdown(titulo, conteudo)}>
            Baixar .md
          </button>
          <button type="button" className="ad-btn" onClick={onSalvar}>
            <Bookmark size={14} /> Salvar na biblioteca
          </button>
        </div>
      </footer>
    </aside>
  );
}
