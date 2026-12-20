import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, Copy, Plus } from "lucide-react";
import { Aviso, Cabecalho, Carregando, EstadoErro, EstadoVazio, useTitulo } from "../comuns";
import FormularioTurma from "./FormTurma";
import { useProfessor } from "./ProfessorDados";
import { ROTA } from "./rotas";
import { formTurmaVazio, textoAlunos } from "./logica";

export default function Turmas() {
  useTitulo("Turmas");
  const { estado, recarregar, criarTurma } = useProfessor();
  const [params, setParams] = useSearchParams();
  const [criada, setCriada] = useState<string | null>(null);
  const [verArquivadas, setVerArquivadas] = useState(false);
  const [busca, setBusca] = useState("");
  const [copiadoId, setCopiadoId] = useState<string | null>(null);
  const criando = params.get("nova") === "1";

  const abrirForm = () => setParams({ nova: "1" }, { replace: true });
  const fecharForm = () => setParams({}, { replace: true });

  const todasTurmas = estado.status === "pronto" ? estado.turmas : [];
  const ativas = useMemo(() => todasTurmas.filter((t) => !t.arquivada), [todasTurmas]);
  const arquivadas = useMemo(() => todasTurmas.filter((t) => t.arquivada), [todasTurmas]);
  const lista = useMemo(() => {
    const base = verArquivadas ? arquivadas : ativas;
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    if (!termo) return base;
    return base.filter(
      (t) =>
        t.nome.toLocaleLowerCase("pt-BR").includes(termo) ||
        t.disciplina.toLocaleLowerCase("pt-BR").includes(termo) ||
        t.codigo.toLocaleLowerCase("pt-BR").includes(termo),
    );
  }, [verArquivadas, arquivadas, ativas, busca]);

  async function copiarCodigo(e: React.MouseEvent, id: string, codigo: string) {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiadoId(id);
      window.setTimeout(() => setCopiadoId((atual) => (atual === id ? null : atual)), 1800);
    } catch {
      // ignora
    }
  }

  if (estado.status === "carregando") return <Carregando linhas={3} rotulo="Carregando turmas…" />;
  if (estado.status === "erro") return <EstadoErro mensagem={estado.mensagem} onTentar={() => void recarregar()} />;

  return (
    <>
      <Cabecalho
        titulo="Turmas"
        descricao="Crie turmas, copie o código de acesso em 1 clique e acompanhe alunos e atividades."
        acoes={
          criando ? null : (
            <button type="button" className="edc-btn edc-btn-primario" onClick={abrirForm}>
              <Plus aria-hidden="true" size={16} /> Nova turma
            </button>
          )
        }
      />

      {criada ? <Aviso tipo="sucesso">{criada}</Aviso> : null}

      {criando ? (
        <section className="edc-cartao" aria-labelledby="pr-nova">
          <h2 id="pr-nova">Nova turma</h2>
          <FormularioTurma
            inicial={formTurmaVazio()}
            rotuloEnviar="Criar turma"
            onCancelar={fecharForm}
            onEnviar={async (d) => {
              const t = await criarTurma(d);
              setCriada(`Turma "${t.nome}" criada. Código para os alunos: ${t.codigo}`);
              fecharForm();
            }}
          />
        </section>
      ) : null}

      {todasTurmas.length > 0 ? (
        <div className="edc-ferramentas">
          <div className="edc-filtros" role="group" aria-label="Mostrar turmas">
            <button type="button" className="edc-filtro" aria-pressed={!verArquivadas} onClick={() => setVerArquivadas(false)}>
              Ativas ({ativas.length})
            </button>
            <button type="button" className="edc-filtro" aria-pressed={verArquivadas} onClick={() => setVerArquivadas(true)}>
              Arquivadas ({arquivadas.length})
            </button>
          </div>
          <div className="edc-campo edc-busca">
            <label className="edc-sr" htmlFor="pr-busca-turma">
              Buscar turmas
            </label>
            <input
              id="pr-busca-turma"
              type="search"
              className="edc-entrada"
              placeholder="Buscar por turma, disciplina ou código"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>
        </div>
      ) : null}

      {lista.length === 0 ? (
        criando ? null : (
          <EstadoVazio
            titulo={busca.trim() ? "Nenhuma turma encontrada" : verArquivadas ? "Nenhuma turma arquivada" : "Nenhuma turma ainda"}
            texto={
              busca.trim()
                ? "Tente limpar a busca ou trocar entre ativas e arquivadas."
                : verArquivadas
                  ? undefined
                  : "Crie a primeira turma para começar a receber alunos."
            }
            acao={
              busca.trim() ? (
                <button type="button" className="edc-btn edc-btn-secundario" onClick={() => setBusca("")}>
                  Limpar busca
                </button>
              ) : verArquivadas ? undefined : (
                <button type="button" className="edc-btn edc-btn-primario" onClick={abrirForm}>
                  <Plus aria-hidden="true" size={16} /> Criar turma
                </button>
              )
            }
          />
        )
      ) : (
        <section className="edc-painel-vidro">
          <ul className="edc-lista-editorial">
            {lista.map((t) => (
              <li key={t.id}>
                <Link className="edc-linha" to={ROTA.turma(t.id)}>
                  <span className="edc-item-texto">
                    <span className="edc-item-titulo">{t.nome}</span>
                    <span className="edc-item-meta">
                      {t.disciplina}
                      {t.ano_letivo ? ` · ${t.ano_letivo}` : ""} · {textoAlunos(t.total_alunos)} · {t.total_atividades}{" "}
                      {t.total_atividades === 1 ? "atividade" : "atividades"}
                    </span>
                  </span>
                  <span className="edc-item-lado">
                    {t.arquivada ? <span className="edc-selo edc-selo-pendente">Arquivada</span> : null}
                    <button
                      type="button"
                      className="edc-codigo-btn"
                      title="Copiar código da turma"
                      onClick={(e) => void copiarCodigo(e, t.id, t.codigo)}
                    >
                      {copiadoId === t.id ? <Check aria-hidden="true" size={12} /> : <Copy aria-hidden="true" size={12} />}
                      <span>{copiadoId === t.id ? "Copiado" : t.codigo}</span>
                    </button>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
