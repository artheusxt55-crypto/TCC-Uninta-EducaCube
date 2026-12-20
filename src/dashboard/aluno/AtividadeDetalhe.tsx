import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ChevronRight, Send, Sparkles } from "lucide-react";
import { auth } from "../../lib/firebase";
import { apiAluno, type AtividadeDetalhe } from "../../lib/api-plataforma";
import { Aviso, Cabecalho, Carregando, EstadoErro, Selo, useTitulo } from "../comuns";
import { useAluno } from "./AlunoDados";
import { ROTA } from "./rotas";
import { dataHora, textoDaNota, textoDoPrazo } from "./logica";

const LIMITE = 20000;
const msg = (e: unknown) => (e instanceof Error ? e.message : "Algo deu errado. Tente novamente.");
const chaveRascunho = (uid: string | undefined, atvId: string) =>
  uid ? `educacube:rascunho:v1:${uid}:${atvId}` : null;

export default function AtividadeDetalheTela() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { enviarEntrega } = useAluno();
  const campo = useId();

  const [atv, setAtv] = useState<AtividadeDetalhe | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [resposta, setResposta] = useState("");
  const [rascunhoSalvo, setRascunhoSalvo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "sucesso" | "erro"; texto: string } | null>(null);

  const geracaoRef = useRef(0);

  useTitulo(atv?.titulo ?? "Atividade");

  const carregar = useCallback(async () => {
    const minha = ++geracaoRef.current;
    setErro(null);
    try {
      const u = auth.currentUser;
      if (!u) throw new Error("Sessão expirada. Entre novamente.");
      const d = await apiAluno.atividade(u, id);
      if (minha !== geracaoRef.current) return;
      setAtv(d);
      const chave = chaveRascunho(u.uid, id);
      let inicial = d.resposta ?? "";
      if (chave && d.status !== "corrigida") {
        try {
          const salvo = window.localStorage.getItem(chave);
          if (salvo && salvo !== inicial) {
            inicial = salvo;
            setRascunhoSalvo(true);
          }
        } catch {
          // storage bloqueado: segue sem rascunho local
        }
      }
      setResposta(inicial);
    } catch (e) {
      if (minha !== geracaoRef.current) return;
      setErro(msg(e));
    }
  }, [id]);

  useEffect(() => {
    setAtv(null);
    setAviso(null);
    setRascunhoSalvo(false);
    void carregar();
    return () => {
      geracaoRef.current += 1;
    };
  }, [carregar]);

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape" && document.activeElement?.tagName !== "TEXTAREA") {
        navigate(ROTA.atividades);
      }
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [navigate]);

  useEffect(() => {
    if (!atv || atv.status === "corrigida") return;
    const chave = chaveRascunho(auth.currentUser?.uid, atv.id);
    if (!chave) return;
    const timer = window.setTimeout(() => {
      try {
        if (resposta.trim() && resposta !== (atv.resposta ?? "")) {
          window.localStorage.setItem(chave, resposta);
          setRascunhoSalvo(true);
        } else {
          window.localStorage.removeItem(chave);
          setRascunhoSalvo(false);
        }
      } catch {
        // ignora quota/modo privado
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [resposta, atv]);

  if (erro) {
    return (
      <>
        <Link className="edc-voltar" to={ROTA.atividades}>
          <ArrowLeft aria-hidden="true" size={16} /> Voltar às atividades
        </Link>
        <EstadoErro mensagem={erro} onTentar={() => void carregar()} />
      </>
    );
  }
  if (!atv) return <Carregando linhas={3} rotulo="Carregando atividade…" />;

  const encerrado = atv.prazo ? new Date(atv.prazo) < new Date() : false;
  const corrigida = atv.status === "corrigida";
  const podeEnviar = !corrigida && !encerrado;
  const vazio = resposta.trim().length === 0;
  const jaEnviou = atv.enviadaEm !== null;

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!atv || vazio || ocupado) return;
    setOcupado(true);
    setAviso(null);
    try {
      await enviarEntrega(atv.id, resposta);
      const chave = chaveRascunho(auth.currentUser?.uid, atv.id);
      if (chave) {
        try {
          window.localStorage.removeItem(chave);
        } catch {
          // ignora
        }
      }
      setRascunhoSalvo(false);
      await carregar();
      setAviso({ tipo: "sucesso", texto: jaEnviou ? "Resposta atualizada." : "Resposta enviada ao professor." });
    } catch (erro2) {
      setAviso({ tipo: "erro", texto: msg(erro2) });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <>
      <nav className="edc-breadcrumb" aria-label="Caminho">
        <Link to={ROTA.atividades}>Atividades</Link>
        <ChevronRight aria-hidden="true" size={14} />
        <Link to={`${ROTA.atividades}?disciplina=${encodeURIComponent(atv.disciplina)}`}>{atv.disciplina}</Link>
        <ChevronRight aria-hidden="true" size={14} />
        <span aria-current="page">{atv.titulo}</span>
      </nav>

      <Cabecalho
        titulo={atv.titulo}
        descricao={`${atv.disciplina} · ${atv.turma} · ${atv.tipo === "avaliacao" ? "Avaliação" : "Atividade"}`}
        acoes={
          <div className="edc-cabecalho-acoes">
            <Link
              className="edc-btn edc-btn-secundario"
              to={`/aura?tema=${encodeURIComponent(`${atv.disciplina}: ${atv.titulo}`)}`}
            >
              <Sparkles aria-hidden="true" size={14} /> Estudar com a AURA
            </Link>
            <Selo status={atv.status} />
          </div>
        }
      />

      <section className="edc-cartao" aria-label="Informações">
        <dl className="edc-dl">
          <div>
            <dt>Prazo</dt>
            <dd>{atv.prazo ? `${dataHora(atv.prazo)} (${textoDoPrazo(atv.prazo)})` : "Sem prazo"}</dd>
          </div>
          <div>
            <dt>Pontuação</dt>
            <dd>{atv.pontos}</dd>
          </div>
          <div>
            <dt>Sua entrega</dt>
            <dd>{jaEnviou ? dataHora(atv.enviadaEm) : "Ainda não enviada"}</dd>
          </div>
          {corrigida ? (
            <div>
              <dt>Nota</dt>
              <dd>{textoDaNota(atv.nota, atv.pontos)}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      <section className="edc-cartao" aria-labelledby="al-instr">
        <h2 id="al-instr">Instruções</h2>
        {atv.instrucoes ? (
          <p className="edc-texto-longo">{atv.instrucoes}</p>
        ) : (
          <p className="edc-item-meta">O professor não adicionou instruções.</p>
        )}
      </section>

      {corrigida ? (
        <section className="edc-cartao" aria-labelledby="al-fb">
          <h2 id="al-fb">Correção do professor</h2>
          {atv.feedback ? <p className="edc-texto-longo">{atv.feedback}</p> : <p className="edc-item-meta">Sem comentários.</p>}
        </section>
      ) : null}

      <section className="edc-cartao" aria-labelledby="al-resp">
        <h2 id="al-resp">Sua resposta</h2>

        {podeEnviar ? (
          <form className="edc-form" onSubmit={enviar} noValidate>
            <div className="edc-campo">
              <label htmlFor={campo} className="edc-sr">
                Sua resposta
              </label>
              <textarea
                id={campo}
                className="edc-area"
                value={resposta}
                maxLength={LIMITE}
                onChange={(e) => setResposta(e.target.value)}
                placeholder="Escreva sua resposta aqui"
                aria-describedby={`${campo}-n`}
              />
              <small id={`${campo}-n`}>
                {resposta.length.toLocaleString("pt-BR")} / {LIMITE.toLocaleString("pt-BR")} caracteres
                {rascunhoSalvo ? " · rascunho salvo localmente" : ""}
                {jaEnviou ? " · você pode reenviar antes do prazo encerrar ou da correção" : ""}
              </small>
            </div>
            <div>
              <button type="submit" className="edc-btn edc-btn-primario" disabled={vazio || ocupado}>
                <Send aria-hidden="true" size={16} /> {ocupado ? "Enviando…" : jaEnviou ? "Atualizar resposta" : "Enviar resposta"}
              </button>
            </div>
          </form>
        ) : (
          <>
            <p className="edc-item-meta">
              {corrigida ? "Esta atividade já foi corrigida e não pode mais ser alterada." : "O prazo desta atividade encerrou."}
            </p>
            {atv.resposta ? <p className="edc-texto-longo">{atv.resposta}</p> : <p className="edc-item-meta">Nenhuma resposta enviada.</p>}
          </>
        )}

        {aviso ? <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso> : null}
      </section>
    </>
  );
}
