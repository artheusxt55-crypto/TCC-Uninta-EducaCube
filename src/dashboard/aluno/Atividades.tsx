import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Cabecalho, Carregando, EstadoErro, EstadoVazio, Selo, useTitulo } from "../comuns";
import { useAluno } from "./AlunoDados";
import { ROTA } from "./rotas";
import { contagemPorStatus, filtrar, ROTULO_STATUS, textoDaNota, textoDoPrazo, type Filtro } from "./logica";

const FILTROS: Filtro[] = ["todas", "pendente", "atrasada", "entregue", "corrigida"];
type Ordenacao = "prazo" | "nota" | "titulo";

export default function Atividades() {
  useTitulo("Atividades");
  const { estado, recarregar } = useAluno();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [disciplina, setDisciplina] = useState<string>(searchParams.get("disciplina") ?? "todas");
  const [ordenacao, setOrdenacao] = useState<Ordenacao>("prazo");
  const [busca, setBusca] = useState("");

  useEffect(() => {
    const param = searchParams.get("disciplina");
    if (param) setDisciplina(param);
  }, [searchParams]);

  const atividades = estado.status === "pronto" ? estado.atividades : [];
  const disciplinasDisponiveis = useMemo(
    () => Array.from(new Set(atividades.map((a) => a.disciplina))).sort((a, b) => a.localeCompare(b, "pt-BR")),
    [atividades],
  );

  const lista = useMemo(() => {
    const base = filtrar(atividades, filtro, busca).filter((a) => disciplina === "todas" || a.disciplina === disciplina);
    if (ordenacao === "titulo") {
      return [...base].sort((a, b) => a.titulo.localeCompare(b.titulo, "pt-BR"));
    }
    if (ordenacao === "nota") {
      return [...base].sort((a, b) => {
        const na = a.nota !== null && a.pontos > 0 ? a.nota / a.pontos : -1;
        const nb = b.nota !== null && b.pontos > 0 ? b.nota / b.pontos : -1;
        return nb - na;
      });
    }
    return base;
  }, [atividades, filtro, busca, disciplina, ordenacao]);

  const contagem = useMemo(() => contagemPorStatus(atividades), [atividades]);

  function selecionarDisciplina(valor: string) {
    setDisciplina(valor);
    const next = new URLSearchParams(searchParams);
    if (valor === "todas") next.delete("disciplina");
    else next.set("disciplina", valor);
    setSearchParams(next, { replace: true });
  }

  if (estado.status === "carregando") return <Carregando linhas={5} rotulo="Carregando atividades…" />;
  if (estado.status === "erro") return <EstadoErro mensagem={estado.mensagem} onTentar={() => void recarregar()} />;

  return (
    <>
      <Cabecalho titulo="Atividades" descricao="Tudo o que seus professores publicaram, com prazo, filtro por disciplina e situação." />

      {estado.turmas.length === 0 ? (
        <EstadoVazio
          titulo="Você ainda não está em nenhuma turma"
          texto="Entre em uma turma para ver as atividades dela."
          acao={
            <Link className="edc-btn edc-btn-primario" to={ROTA.disciplinas}>
              Entrar em uma turma
            </Link>
          }
        />
      ) : atividades.length === 0 ? (
        <EstadoVazio titulo="Nenhuma atividade publicada" texto="Quando o professor publicar uma atividade, ela aparece aqui." />
      ) : (
        <>
          <div className="edc-ferramentas">
            <div className="edc-filtros" role="group" aria-label="Filtrar por situação">
              {FILTROS.map((f) => (
                <button key={f} type="button" className="edc-filtro" aria-pressed={filtro === f} onClick={() => setFiltro(f)}>
                  {f === "todas" ? `Todas (${atividades.length})` : `${ROTULO_STATUS[f]} (${contagem[f]})`}
                </button>
              ))}
            </div>
            <div className="edc-controles-extras">
              <select
                className="edc-select"
                aria-label="Filtrar por disciplina"
                value={disciplina}
                onChange={(e) => selecionarDisciplina(e.target.value)}
              >
                <option value="todas">Todas as disciplinas</option>
                {disciplinasDisponiveis.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                className="edc-select"
                aria-label="Ordenar atividades"
                value={ordenacao}
                onChange={(e) => setOrdenacao(e.target.value as Ordenacao)}
              >
                <option value="prazo">Ordenar: prazo</option>
                <option value="nota">Ordenar: maior nota</option>
                <option value="titulo">Ordenar: A–Z</option>
              </select>
              <div className="edc-campo edc-busca">
                <label className="edc-sr" htmlFor="al-busca">
                  Buscar atividades
                </label>
                <input
                  id="al-busca"
                  type="search"
                  className="edc-entrada"
                  placeholder="Buscar por título ou disciplina"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                />
              </div>
            </div>
          </div>

          <p className="edc-sr" role="status" aria-live="polite">
            {lista.length} {lista.length === 1 ? "atividade encontrada" : "atividades encontradas"}
          </p>

          {lista.length === 0 ? (
            <EstadoVazio
              titulo="Nada encontrado"
              texto="Nenhuma atividade corresponde aos filtros ou à busca."
              acao={
                <button
                  type="button"
                  className="edc-btn edc-btn-secundario"
                  onClick={() => {
                    setFiltro("todas");
                    selecionarDisciplina("todas");
                    setOrdenacao("prazo");
                    setBusca("");
                  }}
                >
                  Limpar filtros
                </button>
              }
            />
          ) : (
            <ul className="edc-lista-editorial">
              {lista.map((a) => (
                <li key={a.id}>
                  <Link className="edc-linha" to={ROTA.atividade(a.id)}>
                    <span className="edc-item-texto">
                      <span className="edc-item-titulo">{a.titulo}</span>
                      <span className="edc-item-meta">
                        {a.disciplina} · {a.turma} · {a.tipo === "avaliacao" ? "Avaliação" : "Atividade"}
                      </span>
                    </span>
                    <span className="edc-item-lado">
                      {a.status === "corrigida" ? (
                        <span className="edc-nota-destaque">{textoDaNota(a.nota, a.pontos)}</span>
                      ) : (
                        <span className={`edc-prazo${a.status === "atrasada" ? " edc-prazo-atrasada" : ""}`}>
                          {textoDoPrazo(a.prazo)}
                        </span>
                      )}
                      <Selo status={a.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}
