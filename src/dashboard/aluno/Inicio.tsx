import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { onAuthStateChanged, type User } from "firebase/auth";
import { ArrowRight, ArrowUpRight, Clock, RefreshCw } from "lucide-react";
import { auth } from "../../lib/firebase";
import { Barra, Cabecalho, EstadoErro, EstadoVazio, Selo, useTitulo } from "../comuns";
import { useAluno } from "./AlunoDados";
import EntrarNaTurma from "./EntrarNaTurma";
import { ROTA } from "./rotas";
import { aFazer, atrasadas, dataCurta, percentual, primeiroNome, saudacao, textoDaNota, textoDoPrazo } from "./logica";

export default function Inicio() {
  useTitulo("Início");
  const { estado, recarregar } = useAluno();
  const [usuario, setUsuario] = useState<User | null>(() => auth.currentUser);

  useEffect(() => onAuthStateChanged(auth, (u) => setUsuario(u)), []);

  const nome = primeiroNome(usuario?.displayName, usuario?.email);
  const hojeFmt = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const [atualizando, setAtualizando] = useState(false);

  async function atualizarPainel() {
    setAtualizando(true);
    try {
      await recarregar();
    } finally {
      setAtualizando(false);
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

  const { turmas, atividades, progresso } = estado;

  if (turmas.length === 0) {
    return (
      <>
        <Cabecalho titulo={`${saudacao()}, ${nome}`} descricao="Bem-vindo ao EducaCube. Entre na sua primeira turma para começar." />
        <EstadoVazio
          titulo="Você ainda não está em nenhuma turma"
          texto="Assim que você entrar com o código do professor, suas atividades, prazos e notas aparecem aqui."
        />
        <EntrarNaTurma titulo="Tenho um código de turma" />
      </>
    );
  }

  const pendentes = aFazer(atividades);
  const urgente = pendentes[0] ?? null;
  const filaRestante = pendentes.slice(1, 5);
  const corrigidas = atividades
    .filter((a) => a.status === "corrigida")
    .sort((a, b) => new Date(b.corrigidaEm ?? 0).getTime() - new Date(a.corrigidaEm ?? 0).getTime())
    .slice(0, 4);
  const nAtrasadas = atrasadas(atividades).length;
  const entregaPct = percentual(progresso.entregues, progresso.total);
  const mediaNum = progresso.mediaPercentual ?? 0;
  const raio = 46;
  const circ = 2 * Math.PI * raio;
  const dashOffset = circ - (circ * Math.min(100, Math.max(0, mediaNum))) / 100;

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
              title="Atualizar dados do painel"
              aria-label="Atualizar dados do painel"
            >
              <RefreshCw aria-hidden="true" size={13} className={atualizando ? "edc-girando" : ""} />
              <span>{atualizando ? "Atualizando…" : "Atualizar"}</span>
            </button>
          </div>
          <h1 className="edc-display-titulo">
            {saudacao()}, <em>{nome}</em>.
          </h1>
          <p className="edc-masthead-sub">
            {pendentes.length === 0
              ? "Todas as entregas estão em dia."
              : `${pendentes.length} ${pendentes.length === 1 ? "entrega aberta" : "entregas abertas"}${
                  nAtrasadas ? ` · ${nAtrasadas} em atraso` : ""
                }.`}
          </p>
        </div>

        <dl className="edc-kpi-trio" aria-label="Resumo rápido">
          <div>
            <dt>Turmas</dt>
            <dd>{turmas.length}</dd>
          </div>
          <div>
            <dt>Entregues</dt>
            <dd>
              {progresso.entregues}
              <span>/{progresso.total}</span>
            </dd>
          </div>
          <div>
            <dt>Média geral</dt>
            <dd className="edc-kpi-destaque">
              {progresso.mediaPercentual === null ? "—" : `${progresso.mediaPercentual}%`}
            </dd>
          </div>
        </dl>
      </header>

      {urgente ? (
        <Link className="edc-focus-bar" to={ROTA.atividade(urgente.id)}>
          <div className="edc-focus-bar-esq">
            <div className="edc-focus-tags">
              <span className="edc-kicker">Próxima prioridade</span>
              <Selo status={urgente.status} />
            </div>
            <h2 className="edc-focus-titulo">{urgente.titulo}</h2>
            <p className="edc-item-meta">
              {urgente.disciplina} · {urgente.turma} · {urgente.pontos} pontos
            </p>
          </div>
          <div className="edc-focus-bar-dir">
            <span className={`edc-focus-prazo${urgente.status === "atrasada" ? " edc-prazo-atrasada" : ""}`}>
              <Clock aria-hidden="true" size={14} />
              {textoDoPrazo(urgente.prazo)}
            </span>
            <span className="edc-spotlight-acao">
              Abrir atividade <ArrowRight aria-hidden="true" size={15} />
            </span>
          </div>
        </Link>
      ) : (
        <div className="edc-focus-bar edc-focus-bar-ok">
          <div className="edc-focus-bar-esq">
            <span className="edc-kicker">Ritmo em dia</span>
            <h2 className="edc-focus-titulo">Nenhuma pendência aberta agora</h2>
            <p className="edc-item-meta">Quando um professor publicar nova atividade, ela aparece em destaque aqui.</p>
          </div>
        </div>
      )}

      <section className="edc-palco-unificado" aria-label="Entregas e notas">
        <div className="edc-palco-col" aria-labelledby="al-prox">
          <div className="edc-bloco-cabeca">
            <div>
              <span className="edc-kicker">Fila de entregas</span>
              <h2 id="al-prox">Na sequência</h2>
            </div>
            <Link className="edc-link-sublinhado" to={ROTA.atividades}>
              Ver todas ({atividades.length})
            </Link>
          </div>
          {filaRestante.length === 0 ? (
            <p className="edc-item-meta">
              {urgente ? "Apenas a atividade em destaque acima está pendente." : "Nada pendente no momento."}
            </p>
          ) : (
            <ul className="edc-lista-editorial">
              {filaRestante.map((a, idx) => (
                <li key={a.id}>
                  <Link className="edc-linha" to={ROTA.atividade(a.id)}>
                    <span className="edc-linha-idx" aria-hidden="true">
                      {String(idx + 2).padStart(2, "0")}
                    </span>
                    <span className="edc-item-texto">
                      <span className="edc-item-titulo">{a.titulo}</span>
                      <span className="edc-item-meta">
                        {a.disciplina} · {a.turma}
                      </span>
                    </span>
                    <span className="edc-item-lado">
                      <span className={`edc-prazo${a.status === "atrasada" ? " edc-prazo-atrasada" : ""}`}>
                        {textoDoPrazo(a.prazo)}
                      </span>
                      <Selo status={a.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="edc-palco-col edc-palco-col-dir" aria-labelledby="al-notas">
          <div className="edc-bloco-cabeca">
            <div>
              <span className="edc-kicker">Correções</span>
              <h2 id="al-notas">Notas recentes</h2>
            </div>
            <Link className="edc-link-sublinhado" to={ROTA.progresso}>
              Progresso
            </Link>
          </div>

          <div className="edc-mini-progresso">
            <svg className="edc-mini-anel" viewBox="0 0 112 112" aria-hidden="true">
              <circle className="edc-anel-trilho" cx="56" cy="56" r={raio} />
              <circle
                className="edc-anel-valor"
                cx="56"
                cy="56"
                r={raio}
                strokeDasharray={circ}
                strokeDashoffset={progresso.mediaPercentual === null ? circ : dashOffset}
              />
            </svg>
            <div className="edc-mini-progresso-texto">
              <strong>{progresso.mediaPercentual === null ? "Sem média ainda" : `${progresso.mediaPercentual}% de aproveitamento`}</strong>
              <span>
                {entregaPct === null ? "Sem atividades concluídas" : `${entregaPct}% das atividades entregues · ${progresso.corrigidas} corrigidas`}
              </span>
            </div>
          </div>

          {corrigidas.length === 0 ? (
            <p className="edc-item-meta">Quando um professor corrigir uma atividade, a nota aparece aqui.</p>
          ) : (
            <ul className="edc-lista-editorial">
              {corrigidas.map((a) => (
                <li key={a.id}>
                  <Link className="edc-linha" to={ROTA.atividade(a.id)}>
                    <span className="edc-item-texto">
                      <span className="edc-item-titulo">{a.titulo}</span>
                      <span className="edc-item-meta">
                        {a.disciplina} · {dataCurta(a.corrigidaEm)}
                      </span>
                    </span>
                    <span className="edc-nota-destaque">{textoDaNota(a.nota, a.pontos)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="edc-bloco" aria-labelledby="al-disc">
        <div className="edc-bloco-cabeca">
          <div>
            <span className="edc-kicker">Panorama</span>
            <h2 id="al-disc">Disciplinas em andamento</h2>
          </div>
          <Link className="edc-link-sublinhado" to={ROTA.disciplinas}>
            Gerenciar turmas <ArrowUpRight aria-hidden="true" size={14} style={{ display: "inline", verticalAlign: "-2px" }} />
          </Link>
        </div>
        <div className="edc-disc-strip">
          {progresso.disciplinas.map((d) => (
            <Link
              key={d.turmaId}
              className="edc-disc-pill-card"
              to={`${ROTA.atividades}?disciplina=${encodeURIComponent(d.disciplina)}`}
            >
              <div className="edc-disc-topo">
                <div>
                  <span className="edc-kicker">{d.turma}</span>
                  <h3>{d.disciplina}</h3>
                </div>
                <span className="edc-nota-destaque">
                  {d.mediaPercentual === null ? "—" : `${d.mediaPercentual}%`}
                </span>
              </div>
              <p className="edc-item-meta">
                {d.entregues} de {d.total} entregues · {d.corrigidas} corrigidas
              </p>
              <Barra
                valor={d.total ? Math.round((d.entregues / d.total) * 100) : null}
                rotulo={`Entregas em ${d.disciplina}`}
              />
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
