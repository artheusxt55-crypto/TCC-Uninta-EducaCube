import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { onAuthStateChanged, type User } from "firebase/auth";
import { ArrowRight, Check, Copy, Plus, RefreshCw, Sparkles } from "lucide-react";
import { auth } from "../../lib/firebase";
import { Cabecalho, EstadoErro, EstadoVazio, useTitulo } from "../comuns";
import { primeiroNome, saudacao } from "../aluno/logica";
import { useProfessor } from "./ProfessorDados";
import { ROTA } from "./rotas";
import { textoAlunos } from "./logica";

export default function Inicio() {
  useTitulo("Início");
  const { estado, recarregar } = useProfessor();
  const [usuario, setUsuario] = useState<User | null>(() => auth.currentUser);
  const [atualizando, setAtualizando] = useState(false);
  const [copiadoId, setCopiadoId] = useState<string | null>(null);

  useEffect(() => onAuthStateChanged(auth, (u) => setUsuario(u)), []);

  const nome = primeiroNome(usuario?.displayName, usuario?.email);
  const hojeFmt = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  async function atualizarPainel() {
    setAtualizando(true);
    try {
      await recarregar();
    } finally {
      setAtualizando(false);
    }
  }

  async function copiarCodigo(e: React.MouseEvent, id: string, codigo: string) {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiadoId(id);
      window.setTimeout(() => setCopiadoId((atual) => (atual === id ? null : atual)), 1800);
    } catch {
      // ignora se clipboard estiver bloqueado
    }
  }

  if (estado.status === "carregando") {
    return (
      <div className="edc-skeleton-painel" role="status" aria-live="polite" aria-busy="true">
        <span className="edc-sr">Carregando seu painel…</span>
        <div className="edc-skel-hero">
          <div className="edc-esqueleto edc-skel-titulo" />
          <div className="edc-esqueleto edc-skel-kpi" />
        </div>
        <div className="edc-esqueleto edc-skel-focus" />
        <div className="edc-skel-grid">
          <div className="edc-esqueleto edc-skel-col" />
          <div className="edc-esqueleto edc-skel-col" />
        </div>
      </div>
    );
  }
  if (estado.status === "erro") return <EstadoErro mensagem={estado.mensagem} onTentar={() => void recarregar()} />;

  const { resumo, turmas } = estado;
  const ativas = turmas.filter((t) => !t.arquivada);

  if (turmas.length === 0) {
    return (
      <>
        <Cabecalho titulo={`${saudacao()}, ${nome}`} descricao="Vamos começar criando sua primeira turma." />
        <EstadoVazio
          titulo="Você ainda não tem turmas"
          texto="Crie uma turma e passe o código para os alunos entrarem. Depois é só publicar atividades e corrigir as entregas."
          acao={
            <Link className="edc-btn edc-btn-primario" to={`${ROTA.turmas}?nova=1`}>
              <Plus aria-hidden="true" size={16} /> Criar primeira turma
            </Link>
          }
        />
      </>
    );
  }

  return (
    <>
      <header className="edc-hero-header">
        <div className="edc-hero-identidade">
          <div className="edc-hero-meta">
            <span className="edc-kicker">{hojeFmt}</span>
            {usuario?.email ? <span className="edc-hero-email">{usuario.email}</span> : null}
            <button
              type="button"
              className="edc-btn-refresh"
              onClick={() => void atualizarPainel()}
              disabled={atualizando}
              aria-label="Atualizar dados do painel"
            >
              <RefreshCw aria-hidden="true" size={13} className={atualizando ? "edc-girando" : ""} />
              <span>{atualizando ? "Atualizando…" : "Atualizar"}</span>
            </button>
          </div>
          <h1 className="edc-display-titulo">
            {saudacao()}, <em>Prof. {nome}</em>.
          </h1>
          <p className="edc-masthead-sub">
            {resumo.a_corrigir === 0
              ? "Nenhuma entrega aguardando correção no momento."
              : `${resumo.a_corrigir} ${resumo.a_corrigir === 1 ? "entrega aguarda" : "entregas aguardam"} sua correção.`}
          </p>
        </div>

        <dl className="edc-kpi-trio edc-kpi-quad" aria-label="Resumo docente">
          <div>
            <dt>Turmas</dt>
            <dd>{resumo.turmas}</dd>
          </div>
          <div>
            <dt>Alunos</dt>
            <dd>{resumo.alunos}</dd>
          </div>
          <div>
            <dt>Atividades</dt>
            <dd>{resumo.atividades}</dd>
          </div>
          <div>
            <dt>A corrigir</dt>
            <dd className={resumo.a_corrigir > 0 ? "edc-kpi-alerta" : "edc-kpi-destaque"}>{resumo.a_corrigir}</dd>
          </div>
        </dl>
      </header>

      <div className="edc-prof-acoes-bar">
        <Link className="edc-focus-bar edc-focus-bar-prof" to={ROTA.turmas}>
          <div className="edc-focus-bar-esq">
            <div className="edc-focus-tags">
              <span className="edc-kicker">Fila de correção</span>
              <span className={`edc-selo ${resumo.a_corrigir > 0 ? "edc-selo-pendente" : "edc-selo-corrigida"}`}>
                {resumo.a_corrigir > 0 ? `${resumo.a_corrigir} pendentes` : "Em dia"}
              </span>
            </div>
            <h2 className="edc-focus-titulo">
              {resumo.a_corrigir > 0
                ? "Revise as entregas enviadas pelos seus alunos"
                : "Todas as entregas publicadas já foram corrigidas"}
            </h2>
            <p className="edc-item-meta">
              {ativas.length} {ativas.length === 1 ? "turma ativa" : "turmas ativas"} · {resumo.alunos}{" "}
              {resumo.alunos === 1 ? "aluno matriculado" : "alunos matriculados"}
            </p>
          </div>
          <div className="edc-focus-bar-dir">
            <span className="edc-spotlight-acao">
              Abrir turmas <ArrowRight aria-hidden="true" size={15} />
            </span>
          </div>
        </Link>

        <div className="edc-prof-atalhos">
          <Link className="edc-btn edc-btn-primario" to={`${ROTA.turmas}?nova=1`}>
            <Plus aria-hidden="true" size={15} /> Nova turma
          </Link>
          <Link className="edc-btn edc-btn-secundario" to="/aura">
            <Sparkles aria-hidden="true" size={15} /> Criar prova ou plano na AURA
          </Link>
        </div>
      </div>

      <section className="edc-bloco" aria-labelledby="pr-turmas">
        <div className="edc-bloco-cabeca">
          <div>
            <span className="edc-kicker">Gestão de sala</span>
            <h2 id="pr-turmas">Suas turmas ativas</h2>
          </div>
          <Link className="edc-link-sublinhado" to={ROTA.turmas}>
            Ver todas ({turmas.length})
          </Link>
        </div>

        {ativas.length === 0 ? (
          <div className="edc-estado">
            <h2>Todas as turmas estão arquivadas</h2>
            <p>Reative uma turma ou crie uma nova para continuar.</p>
          </div>
        ) : (
          <div className="edc-disc-strip">
            {ativas.slice(0, 6).map((t) => (
              <Link key={t.id} className="edc-disc-pill-card edc-prof-turma-card" to={ROTA.turma(t.id)}>
                <div className="edc-disc-topo">
                  <div>
                    <span className="edc-kicker">
                      {t.disciplina}
                      {t.ano_letivo ? ` · ${t.ano_letivo}` : ""}
                    </span>
                    <h3>{t.nome}</h3>
                  </div>
                  <button
                    type="button"
                    className="edc-codigo-btn"
                    title="Copiar código da turma"
                    onClick={(e) => void copiarCodigo(e, t.id, t.codigo)}
                  >
                    {copiadoId === t.id ? <Check aria-hidden="true" size={12} /> : <Copy aria-hidden="true" size={12} />}
                    <span>{copiadoId === t.id ? "Copiado" : t.codigo}</span>
                  </button>
                </div>

                <div className="edc-prof-turma-rodape">
                  <span className="edc-item-meta">{textoAlunos(t.total_alunos)}</span>
                  <span className="edc-item-meta">
                    {t.total_atividades} {t.total_atividades === 1 ? "atividade" : "atividades"}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
